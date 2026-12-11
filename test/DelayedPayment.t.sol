// SPDX-License-Identifier: MIT
pragma solidity ^0.8.34;

import {Test} from "forge-std/Test.sol";
import {DelayPayment, PaymentErrors} from "../src/DelayedPayment.sol";

/// @dev Helper contract whose receive() always reverts, used to verify pull-refund DoS resistance.
contract RevertingGuarantor {
    function depositGuarantee(DelayPayment target, uint256 paymentId) external payable {
        target.addGuarantor{value: msg.value}(paymentId);
    }

    receive() external payable {
        revert("I refuse ETH");
    }
}

contract DelayedPaymentTest is Test {
    DelayPayment public paymentContract;

    address public client = address(0x1111);
    address public provider = address(0x2222);
    address public thirdParty = address(0x3333);
    address public guarantor = address(0x4444);

    string constant AGREEMENT_CID = "bafybeigdyrzt5sfp7udm7hu76uh7y26nf3efuylqabf3oclgtqy55fbzdi";
    string constant DELIVERABLE_CID = "bafybeif255okcs4772x4nffomz6iypa5ptps7zfcg6r4xovuhuxgq2m2ey";
    string constant DELIVERABLE_CID_2 = "bafybeihkoviema7g3gxyt6la7vd5ho32ictqbilu3wnlo3rs7ewhnp7lly";

    function setUp() public {
        paymentContract = new DelayPayment();
        vm.deal(client, 20 ether);
        vm.deal(provider, 20 ether);
        vm.deal(thirdParty, 20 ether);
        vm.deal(guarantor, 20 ether);
    }

    // =========================================================================
    // UC1: Creation de Pago (createPayment)
    // =========================================================================

    function test_CreatePaymentFields() public {
        uint256 dueTime = block.timestamp + 1 days;
        uint256 amount = 1 ether;

        vm.prank(client);
        uint256 paymentId = paymentContract.createPayment(dueTime, amount, provider, AGREEMENT_CID);

        {
            (
                address deb,
                address ben,
                uint256 amt,
                uint256 payed,
                uint48 due,
                string memory agrCID,
                string memory delCID,
                ,,,,,,,
            ) = paymentContract.payments(paymentId);

            assertEq(deb, client, "Debtor mismatch");
            assertEq(ben, provider, "Beneficiary mismatch");
            assertEq(amt, amount, "Amount mismatch");
            assertEq(payed, 0, "Payed must be 0 on creation");
            assertEq(due, uint48(dueTime), "Due time mismatch");
            assertEq(agrCID, AGREEMENT_CID, "Agreement CID mismatch");
            assertEq(delCID, "", "Deliverable CID must be empty initially");
        }
        {
            (
                ,,,,,,,
                bool approved,
                bool disputed,
                bool claimed,
                bool wasSlashed,
                uint256 paidWithId,
                uint256 paysId,
                address guar,
                uint256 guarAmt
            ) = paymentContract.payments(paymentId);

            assertFalse(approved, "Should not be approved initially");
            assertFalse(disputed, "Should not be disputed initially");
            assertFalse(claimed, "Should not be claimed initially");
            assertFalse(wasSlashed, "Should not be slashed initially");
            assertEq(paidWithId, 0, "paidWithPaymentId must be 0");
            assertEq(paysId, 0, "paysPaymentId must be 0");
            assertEq(guar, address(0), "guarantor must be address(0)");
            assertEq(guarAmt, 0, "guarantor_amount must be 0");
        }
    }

    function test_CreatePaymentRevertsOnInvalidInputs() public {
        // Past or equal dueTime
        vm.prank(client);
        vm.expectRevert(PaymentErrors.NotInTime.selector);
        paymentContract.createPayment(block.timestamp, 1 ether, provider, AGREEMENT_CID);

        // Zero amount
        vm.prank(client);
        vm.expectRevert(PaymentErrors.InvalidAmount.selector);
        paymentContract.createPayment(block.timestamp + 1 days, 0, provider, AGREEMENT_CID);

        // Zero beneficiary
        vm.prank(client);
        vm.expectRevert(PaymentErrors.InvalidBeneficiary.selector);
        paymentContract.createPayment(block.timestamp + 1 days, 1 ether, address(0), AGREEMENT_CID);

        // Self-payment (debtor == beneficiary)
        vm.prank(client);
        vm.expectRevert(PaymentErrors.InvalidBeneficiary.selector);
        paymentContract.createPayment(block.timestamp + 1 days, 1 ether, client, AGREEMENT_CID);

        // Empty agreementCID
        vm.prank(client);
        vm.expectRevert(PaymentErrors.InvalidCID.selector);
        paymentContract.createPayment(block.timestamp + 1 days, 1 ether, provider, "");
    }

    // =========================================================================
    // UC2: Carga de Prueba de Trabajo (submitDeliverable)
    // =========================================================================

    function test_SubmitDeliverableAndGuards() public {
        vm.prank(client);
        uint256 paymentId = paymentContract.createPayment(block.timestamp + 1 days, 1 ether, provider, AGREEMENT_CID);

        // Non-beneficiary reverts
        vm.prank(client);
        vm.expectRevert(abi.encodeWithSelector(PaymentErrors.NotBeneficiary.selector, client, paymentId));
        paymentContract.submitDeliverable(paymentId, DELIVERABLE_CID);

        // Empty CID reverts
        vm.prank(provider);
        vm.expectRevert(PaymentErrors.InvalidCID.selector);
        paymentContract.submitDeliverable(paymentId, "");

        // Valid submission emits DeliverableSubmitted with indexed debtor
        vm.expectEmit(true, true, false, true);
        emit DelayPayment.DeliverableSubmitted(paymentId, client, DELIVERABLE_CID);
        vm.prank(provider);
        paymentContract.submitDeliverable(paymentId, DELIVERABLE_CID);

        // Once approved, overwriting deliverable reverts
        vm.prank(client);
        paymentContract.approvePayment(paymentId);

        vm.prank(provider);
        vm.expectRevert(abi.encodeWithSelector(PaymentErrors.AlreadyApproved.selector, paymentId));
        paymentContract.submitDeliverable(paymentId, DELIVERABLE_CID_2);
    }

    // =========================================================================
    // UC3: Pago de Deuda (pay)
    // =========================================================================

    function test_PayPartialAndFullAndGuards() public {
        vm.prank(client);
        uint256 paymentId = paymentContract.createPayment(block.timestamp + 1 days, 1 ether, provider, AGREEMENT_CID);

        // Non-debtor reverts
        vm.prank(provider);
        vm.expectRevert(abi.encodeWithSelector(PaymentErrors.NotYourDebt.selector, provider, paymentId));
        paymentContract.pay{value: 0.5 ether}(paymentId);

        // Zero value reverts
        vm.prank(client);
        vm.expectRevert(PaymentErrors.InvalidAmount.selector);
        paymentContract.pay{value: 0}(paymentId);

        // Partial payment emits PaymentFunded
        vm.expectEmit(true, true, false, true);
        emit DelayPayment.PaymentFunded(paymentId, client, 0.4 ether, 0.4 ether);
        vm.prank(client);
        paymentContract.pay{value: 0.4 ether}(paymentId);

        // Overpayment reverts
        vm.prank(client);
        vm.expectRevert(abi.encodeWithSelector(PaymentErrors.OverpaymentError.selector, 0.7 ether, 0.6 ether));
        paymentContract.pay{value: 0.7 ether}(paymentId);

        // Remaining payment succeeds
        vm.prank(client);
        paymentContract.pay{value: 0.6 ether}(paymentId);

        // Paying again after full payment reverts Payed
        vm.prank(client);
        vm.expectRevert(abi.encodeWithSelector(PaymentErrors.Payed.selector, paymentId));
        paymentContract.pay{value: 0.1 ether}(paymentId);
    }

    // =========================================================================
    // Standalone approvePayment & UC4: splitAndApproveMilestone
    // =========================================================================

    function test_ApprovePaymentStandalone() public {
        vm.prank(client);
        uint256 paymentId = paymentContract.createPayment(block.timestamp + 10 days, 1 ether, provider, AGREEMENT_CID);

        // Cannot approve before deliverable
        vm.prank(client);
        vm.expectRevert(abi.encodeWithSelector(PaymentErrors.DeliverableMissing.selector, paymentId));
        paymentContract.approvePayment(paymentId);

        vm.prank(provider);
        paymentContract.submitDeliverable(paymentId, DELIVERABLE_CID);

        // Non-debtor cannot approve
        vm.prank(provider);
        vm.expectRevert(abi.encodeWithSelector(PaymentErrors.NotYourDebt.selector, provider, paymentId));
        paymentContract.approvePayment(paymentId);

        // Debtor approves -> emits PaymentApproved
        vm.expectEmit(true, true, true, false);
        emit DelayPayment.PaymentApproved(paymentId, client, provider);
        vm.prank(client);
        paymentContract.approvePayment(paymentId);

        // Paying and claiming early (before dueTime) succeeds because approved == true
        vm.prank(client);
        paymentContract.pay{value: 1 ether}(paymentId);

        uint256 balBefore = provider.balance;
        vm.prank(provider);
        paymentContract.claim(paymentId);
        assertEq(provider.balance - balBefore, 1 ether, "Provider should claim early after approvePayment");
    }

    function test_SplitAndApproveMilestoneUnfunded() public {
        vm.prank(client);
        uint256 parentId = paymentContract.createPayment(block.timestamp + 10 days, 1 ether, provider, AGREEMENT_CID);

        // Reverts without deliverable
        vm.prank(client);
        vm.expectRevert(abi.encodeWithSelector(PaymentErrors.DeliverableMissing.selector, parentId));
        paymentContract.splitAndApproveMilestone{value: 0.4 ether}(parentId, 0.4 ether);

        vm.prank(provider);
        paymentContract.submitDeliverable(parentId, DELIVERABLE_CID);

        vm.prank(client);
        uint256 milestoneId = paymentContract.splitAndApproveMilestone{value: 0.4 ether}(parentId, 0.4 ether);

        (,, uint256 remAmt, uint256 remPayed,,, string memory parentDel, bool parentApproved,,,,,,,) =
            paymentContract.payments(parentId);
        assertEq(remAmt, 0.6 ether, "Parent amount should be 0.6 ether");
        assertEq(remPayed, 0, "Parent payed should remain 0");
        assertEq(parentDel, "", "Parent deliverableCID should be cleared");
        assertFalse(parentApproved, "Parent should not be approved");

        (,, uint256 mAmt, uint256 mPayed,,, string memory mDel, bool mApproved,,,,,,,) =
            paymentContract.payments(milestoneId);
        assertEq(mAmt, 0.4 ether);
        assertEq(mPayed, 0.4 ether);
        assertEq(mDel, DELIVERABLE_CID);
        assertTrue(mApproved);

        uint256 providerBalBefore = provider.balance;
        vm.prank(provider);
        paymentContract.claim(milestoneId);
        assertEq(provider.balance - providerBalBefore, 0.4 ether);
    }

    function test_SplitAndApproveMilestoneAlreadyFundedZeroLockup() public {
        vm.prank(client);
        uint256 parentId = paymentContract.createPayment(block.timestamp + 10 days, 1 ether, provider, AGREEMENT_CID);

        // Client pre-funds 100% into escrow
        vm.prank(client);
        paymentContract.pay{value: 1 ether}(parentId);

        vm.prank(provider);
        paymentContract.submitDeliverable(parentId, DELIVERABLE_CID);

        // Split 0.4 ETH milestone with msg.value == 0 (draws from escrow!)
        vm.prank(client);
        uint256 milestoneId = paymentContract.splitAndApproveMilestone{value: 0}(parentId, 0.4 ether);

        (,, uint256 remAmt, uint256 remPayed,,,,,,,,,,,) = paymentContract.payments(parentId);
        assertEq(remAmt, 0.6 ether);
        assertEq(remPayed, 0.6 ether, "Parent payed must stay equal to remaining 0.6 ether");

        // Provider claims milestone (0.4 ETH), then later delivers & claims remaining parent (0.6 ETH)
        uint256 balBefore = provider.balance;
        vm.prank(provider);
        paymentContract.claim(milestoneId);

        vm.prank(provider);
        paymentContract.submitDeliverable(parentId, DELIVERABLE_CID_2);
        vm.warp(block.timestamp + 11 days);
        vm.prank(provider);
        paymentContract.claim(parentId);

        assertEq(provider.balance - balBefore, 1 ether, "Provider receives exact 1 ETH total");
        assertEq(address(paymentContract).balance, 0, "Zero ETH trapped in contract");
    }

    function test_SplitAndApproveMilestoneMixedFundingAndFullApproval() public {
        vm.prank(client);
        uint256 parentId = paymentContract.createPayment(block.timestamp + 10 days, 1 ether, provider, AGREEMENT_CID);

        // Client funds 0.6 ETH upfront
        vm.prank(client);
        paymentContract.pay{value: 0.6 ether}(parentId);

        vm.prank(provider);
        paymentContract.submitDeliverable(parentId, DELIVERABLE_CID);

        // Client sends 0.4 ETH fresh ETH while approving 0.4 ETH milestone -> parent stays 0.6/0.6 funded!
        vm.prank(client);
        uint256 milestoneId = paymentContract.splitAndApproveMilestone{value: 0.4 ether}(parentId, 0.4 ether);

        (,, uint256 remAmt, uint256 remPayed,,,,,,,,,,,) = paymentContract.payments(parentId);
        assertEq(remAmt, 0.6 ether);
        assertEq(remPayed, 0.6 ether, "Parent retains 0.6 ether funded");

        // Now approve 100% of remaining parent in place (returns parentId, no zombie payment)
        vm.prank(provider);
        paymentContract.submitDeliverable(parentId, DELIVERABLE_CID_2);
        vm.prank(client);
        uint256 approvedId = paymentContract.splitAndApproveMilestone{value: 0}(parentId, 0.6 ether);
        assertEq(approvedId, parentId, "100% split should approve parent in place");

        vm.prank(provider);
        paymentContract.claim(milestoneId);
        vm.prank(provider);
        paymentContract.claim(parentId);
        assertEq(address(paymentContract).balance, 0);
    }

    // =========================================================================
    // UC5: Cobro de Deuda (claim)
    // =========================================================================

    function test_CannotClaimUnpaidOrTwice() public {
        vm.prank(client);
        uint256 paymentId = paymentContract.createPayment(block.timestamp + 1 hours, 1 ether, provider, AGREEMENT_CID);

        vm.prank(provider);
        paymentContract.submitDeliverable(paymentId, DELIVERABLE_CID);
        vm.warp(block.timestamp + 2 hours);

        // Unpaid reverts
        vm.prank(provider);
        vm.expectRevert(abi.encodeWithSelector(PaymentErrors.Unpayed.selector, paymentId));
        paymentContract.claim(paymentId);

        // Pay and claim
        vm.prank(client);
        paymentContract.pay{value: 1 ether}(paymentId);

        vm.expectEmit(true, true, false, true);
        emit DelayPayment.PaymentClaimed(paymentId, provider, 1 ether);
        vm.prank(provider);
        paymentContract.claim(paymentId);

        // Claiming a second time reverts AlreadyClaimed
        vm.prank(provider);
        vm.expectRevert(abi.encodeWithSelector(PaymentErrors.AlreadyClaimed.selector, paymentId));
        paymentContract.claim(paymentId);
    }

    // =========================================================================
    // UC6: Pago de Deuda con Deuda Cruzada (payWithPayment + claim resolution)
    // =========================================================================

    function test_PayWithPaymentExactMatchAndClaimResolution() public {
        // User A (thirdParty) owes User B (client) 1 ETH due in 2 days (unapproved, undelivered)
        vm.prank(thirdParty);
        uint256 withId = paymentContract.createPayment(block.timestamp + 2 days, 1 ether, client, AGREEMENT_CID);

        // User B (client) owes User C (provider) 1 ETH due in 3 days
        vm.prank(client);
        uint256 debtId = paymentContract.createPayment(block.timestamp + 3 days, 1 ether, provider, AGREEMENT_CID);

        // User B links withId to pay debtId
        vm.prank(client);
        uint256 linkedId = paymentContract.payWithPayment(withId, debtId);
        assertEq(linkedId, withId, "Exact amount reuses withId");

        // Verify links and that debtId is NOT claimed yet
        (,,,,,,,,, bool debtClaimed,, uint256 paidWithId,,,) = paymentContract.payments(debtId);
        (,,,,,,,,,,,, uint256 paysId,,) = paymentContract.payments(withId);
        assertFalse(debtClaimed, "Settled debt must remain unclaimed until claim()");
        assertEq(paidWithId, withId);
        assertEq(paysId, debtId);

        // User B (original beneficiary of withId) can still submit deliverable to User A
        vm.prank(client);
        paymentContract.submitDeliverable(withId, DELIVERABLE_CID);

        // User A pays withId
        vm.prank(thirdParty);
        paymentContract.pay{value: 1 ether}(withId);

        // User B CANNOT directly claim withId because it is pledged to debtId
        vm.warp(block.timestamp + 4 days);
        vm.prank(client);
        vm.expectRevert(abi.encodeWithSelector(PaymentErrors.PaymentAlreadyLinked.selector, withId));
        paymentContract.claim(withId);

        // User C submits deliverable on debtId and claims debtId -> receives User A's 1 ETH & closes both
        vm.prank(provider);
        paymentContract.submitDeliverable(debtId, DELIVERABLE_CID_2);

        uint256 providerBalBefore = provider.balance;
        vm.prank(provider);
        paymentContract.claim(debtId);

        assertEq(provider.balance - providerBalBefore, 1 ether, "Provider receives full 1 ETH");
        (,,,,,,,,, bool dClaimed,,,,,) = paymentContract.payments(debtId);
        (,,,,,,,,, bool wClaimed,,,,,) = paymentContract.payments(withId);
        assertTrue(dClaimed);
        assertTrue(wClaimed);
    }

    function test_PayWithPaymentPartiallyFundedDebtAndSplit() public {
        // User A (thirdParty) owes User B (client) 2 ETH due in 2 days (pre-funded 1 ETH)
        vm.prank(thirdParty);
        uint256 withId = paymentContract.createPayment(block.timestamp + 2 days, 2 ether, client, AGREEMENT_CID);
        vm.prank(thirdParty);
        paymentContract.pay{value: 1 ether}(withId);

        // User B (client) owes User C (provider) 1 ETH due in 3 days, already partially funded 0.3 ETH
        vm.prank(client);
        uint256 debtId = paymentContract.createPayment(block.timestamp + 3 days, 1 ether, provider, AGREEMENT_CID);
        vm.prank(client);
        paymentContract.pay{value: 0.3 ether}(debtId);

        // Owed on debtId is 0.7 ETH -> splits 0.7 ETH off withId (leaving 1.3 ETH on withId)
        vm.prank(client);
        uint256 linkedId = paymentContract.payWithPayment(withId, debtId);
        assertTrue(linkedId != withId, "Should split off a new linked payment");

        (,, uint256 withRemAmt, uint256 withRemPayed,,,,,,,,,,,) = paymentContract.payments(withId);
        assertEq(withRemAmt, 1.3 ether, "Remaining receivable amount should be 1.3 ETH");
        assertEq(withRemPayed, 0.3 ether, "Remaining receivable payed should be 0.3 ETH");

        (,, uint256 linkedAmt, uint256 linkedPayed,,,,,,,,, uint256 linkedPaysId,,) =
            paymentContract.payments(linkedId);
        assertEq(linkedAmt, 0.7 ether, "Linked payment covers exact 0.7 ETH owed");
        assertEq(linkedPayed, 0.7 ether, "Linked payment inherits 0.7 ETH already funded by User A");
        assertEq(linkedPaysId, debtId);

        // Both deliverables submitted, warp past dueTime, User C claims debtId -> receives 0.3 + 0.7 = 1 ETH
        vm.prank(client);
        paymentContract.submitDeliverable(linkedId, DELIVERABLE_CID);
        vm.prank(provider);
        paymentContract.submitDeliverable(debtId, DELIVERABLE_CID_2);

        vm.warp(block.timestamp + 4 days);
        uint256 balBefore = provider.balance;
        vm.prank(provider);
        paymentContract.claim(debtId);
        assertEq(provider.balance - balBefore, 1 ether, "Provider receives 0.3 (debt) + 0.7 (linked) = 1 ETH");
    }

    function test_PayWithPaymentPaidUnclaimedReceivablePastDue() public {
        // User A owes User B 1 ETH due in 1 day, fully paid
        vm.prank(thirdParty);
        uint256 withId = paymentContract.createPayment(block.timestamp + 1 days, 1 ether, client, AGREEMENT_CID);
        vm.prank(thirdParty);
        paymentContract.pay{value: 1 ether}(withId);
        vm.prank(client);
        paymentContract.submitDeliverable(withId, DELIVERABLE_CID);

        // User B owes User C 1 ETH due in 5 days
        vm.prank(client);
        uint256 debtId = paymentContract.createPayment(block.timestamp + 5 days, 1 ether, provider, AGREEMENT_CID);

        // Warp to day 2 (withId is past dueTime, but already paid & unclaimed -> eligible!)
        vm.warp(block.timestamp + 2 days);
        vm.prank(client);
        uint256 linkedId = paymentContract.payWithPayment(withId, debtId);
        assertEq(linkedId, withId);
    }

    function test_PayWithPaymentRevertsOnInvalidCases() public {
        vm.prank(thirdParty);
        uint256 withId = paymentContract.createPayment(block.timestamp + 5 days, 0.5 ether, client, AGREEMENT_CID);
        vm.prank(client);
        uint256 debtId = paymentContract.createPayment(block.timestamp + 2 days, 1 ether, provider, AGREEMENT_CID);

        // Same payment reverts
        vm.prank(client);
        vm.expectRevert(PaymentErrors.SamePayment.selector);
        paymentContract.payWithPayment(debtId, debtId);

        // withId dueTime > debtId dueTime and unpaid -> PaymentNotEligibleForCrossPay
        vm.prank(client);
        vm.expectRevert(abi.encodeWithSelector(PaymentErrors.PaymentNotEligibleForCrossPay.selector, withId));
        paymentContract.payWithPayment(withId, debtId);

        // Even if dueTime is valid, insufficient amount reverts UnderpaymentError
        vm.prank(thirdParty);
        uint256 smallWithId = paymentContract.createPayment(block.timestamp + 1 days, 0.5 ether, client, AGREEMENT_CID);
        vm.prank(client);
        vm.expectRevert(abi.encodeWithSelector(PaymentErrors.UnderpaymentError.selector, 1 ether, 0.5 ether));
        paymentContract.payWithPayment(smallWithId, debtId);
    }

    // =========================================================================
    // UC7: Penalizacion de Cliente (slashPayer) & Strict wasSlashed Recovery
    // =========================================================================

    function test_SlashPayerOnlyOnceAndRecoveryOnFullPay() public {
        // Payment 1 (will be slashed) & Payment 2 (never slashed)
        vm.prank(client);
        uint256 p1 = paymentContract.createPayment(block.timestamp + 1 hours, 1 ether, provider, AGREEMENT_CID);
        vm.prank(client);
        uint256 p2 = paymentContract.createPayment(block.timestamp + 1 hours, 1 ether, provider, AGREEMENT_CID);

        vm.prank(provider);
        paymentContract.submitDeliverable(p1, DELIVERABLE_CID);
        vm.prank(provider);
        paymentContract.submitDeliverable(p2, DELIVERABLE_CID);

        // Client pays p2 in full, leaves p1 unpaid
        vm.prank(client);
        paymentContract.pay{value: 1 ether}(p2);

        vm.warp(block.timestamp + 2 hours);

        // Non-beneficiary cannot slash
        vm.prank(thirdParty);
        vm.expectRevert(abi.encodeWithSelector(PaymentErrors.NotBeneficiary.selector, thirdParty, p1));
        paymentContract.slashPayer(p1);

        // Beneficiary slashes p1
        vm.prank(provider);
        paymentContract.slashPayer(p1);
        assertEq(paymentContract.slashed(client), 1);

        // Re-slashing p1 reverts AlreadySlashed
        vm.prank(provider);
        vm.expectRevert(abi.encodeWithSelector(PaymentErrors.AlreadySlashed.selector, p1));
        paymentContract.slashPayer(p1);

        // Claiming UNSLASHED p2 must NOT decrement slashed[client]!
        vm.prank(provider);
        paymentContract.claim(p2);
        assertEq(paymentContract.slashed(client), 1, "Claiming unslashed payment must not unslash debtor");

        // Partial split on slashed p1 is blocked
        vm.prank(client);
        vm.expectRevert(abi.encodeWithSelector(PaymentErrors.AlreadySlashed.selector, p1));
        paymentContract.splitAndApproveMilestone{value: 0.1 ether}(p1, 0.1 ether);

        // Slashed debtor cannot create new payments
        vm.prank(client);
        vm.expectRevert(abi.encodeWithSelector(PaymentErrors.SlashedDebtor.selector, client));
        paymentContract.createPayment(block.timestamp + 1 days, 1 ether, provider, AGREEMENT_CID);

        // Once debtor pays p1 in full, slashed[client] drops to 0 immediately (even before claim)
        vm.prank(client);
        paymentContract.pay{value: 1 ether}(p1);
        assertEq(paymentContract.slashed(client), 0, "Debtor should be unslashed upon full payment");

        // Subsequent claim on p1 does not underflow or double-decrement
        vm.prank(provider);
        paymentContract.claim(p1);
        assertEq(paymentContract.slashed(client), 0);
    }

    function test_SlashPayerAllowsLinkedDebtBeneficiary() public {
        // User A (thirdParty) owes User B (client) 1 ETH; User B links it to pay User C (provider)
        vm.prank(thirdParty);
        uint256 withId = paymentContract.createPayment(block.timestamp + 1 hours, 1 ether, client, AGREEMENT_CID);
        vm.prank(client);
        uint256 debtId = paymentContract.createPayment(block.timestamp + 2 hours, 1 ether, provider, AGREEMENT_CID);

        vm.prank(client);
        paymentContract.payWithPayment(withId, debtId);

        vm.prank(client);
        paymentContract.submitDeliverable(withId, DELIVERABLE_CID);

        vm.warp(block.timestamp + 3 hours);

        // User C (beneficiary of debtId) can slash User A on withId!
        vm.prank(provider);
        paymentContract.slashPayer(withId);
        assertEq(paymentContract.slashed(thirdParty), 1);

        // User B cannot be slashed on debtId because debtId is covered by withId
        vm.prank(provider);
        paymentContract.submitDeliverable(debtId, DELIVERABLE_CID_2);
        vm.prank(provider);
        vm.expectRevert(abi.encodeWithSelector(PaymentErrors.PaymentAlreadyLinked.selector, debtId));
        paymentContract.slashPayer(debtId);
    }

    // =========================================================================
    // UC8: Disputa de Pago (disputePayment & undisputePayment)
    // =========================================================================

    function test_DisputePayableInOneTxAndUndispute() public {
        vm.prank(client);
        uint256 paymentId = paymentContract.createPayment(block.timestamp + 1 hours, 1 ether, provider, AGREEMENT_CID);

        // Cannot dispute before deliverable
        vm.prank(client);
        vm.expectRevert(abi.encodeWithSelector(PaymentErrors.DeliverableMissing.selector, paymentId));
        paymentContract.disputePayment{value: 1 ether}(paymentId);

        vm.prank(provider);
        paymentContract.submitDeliverable(paymentId, DELIVERABLE_CID);

        // Cannot dispute without full payment
        vm.prank(client);
        vm.expectRevert(abi.encodeWithSelector(PaymentErrors.Unpayed.selector, paymentId));
        paymentContract.disputePayment{value: 0.5 ether}(paymentId);

        // Dispute + fund full amount in one tx
        vm.expectEmit(true, true, false, false);
        emit DelayPayment.DisputedPayment(paymentId, provider);
        vm.prank(client);
        paymentContract.disputePayment{value: 1 ether}(paymentId);

        // Beneficiary cannot claim while disputed
        vm.warp(block.timestamp + 2 hours);
        vm.prank(provider);
        vm.expectRevert(abi.encodeWithSelector(PaymentErrors.DisputedPayment.selector, paymentId));
        paymentContract.claim(paymentId);

        // Undispute emits UndisputedPayment and unblocks claim
        vm.expectEmit(true, true, false, false);
        emit DelayPayment.UndisputedPayment(paymentId, provider);
        vm.prank(client);
        paymentContract.undisputePayment(paymentId);

        vm.prank(provider);
        paymentContract.claim(paymentId);
    }

    // =========================================================================
    // Guarantor / Collateral Flows
    // =========================================================================

    function test_SlashPayerTransfersGuaranteeAndKeepsDebtOpen() public {
        vm.prank(client);
        uint256 paymentId = paymentContract.createPayment(block.timestamp + 1 hours, 1 ether, provider, AGREEMENT_CID);

        // Guarantor locks 0.3 ETH collateral
        vm.expectEmit(true, true, false, true);
        emit DelayPayment.GuarantorAssigned(paymentId, guarantor, 0.3 ether);
        vm.prank(guarantor);
        paymentContract.addGuarantor{value: 0.3 ether}(paymentId);

        vm.prank(provider);
        paymentContract.submitDeliverable(paymentId, DELIVERABLE_CID);

        // Warp past dueTime with debtor unpaid
        vm.warp(block.timestamp + 2 hours);

        // slashPayer immediately transfers 0.3 ETH collateral to provider, slashes client, keeps debt open
        uint256 providerBalBefore = provider.balance;
        vm.expectEmit(true, true, true, true);
        emit DelayPayment.GuaranteeExecuted(paymentId, guarantor, provider, 0.3 ether);
        vm.prank(provider);
        paymentContract.slashPayer(paymentId);

        assertEq(provider.balance - providerBalBefore, 0.3 ether, "Provider receives full guarantor_amount on slash");
        assertEq(paymentContract.slashed(client), 1, "Client is slashed");

        (,,,,,,,,, bool claimed,,,,, uint256 guarAmt) = paymentContract.payments(paymentId);
        assertFalse(claimed, "Payment stays open for debtor to cover");
        assertEq(guarAmt, 0, "guarantor_amount zeroed");

        // Debtor covers the full 1 ETH debt -> unslashed, and provider claims 1 ETH
        vm.prank(client);
        paymentContract.pay{value: 1 ether}(paymentId);
        assertEq(paymentContract.slashed(client), 0, "Client unslashed after covering debt");

        vm.prank(provider);
        paymentContract.claim(paymentId);
        assertEq(provider.balance - providerBalBefore, 1.3 ether, "Provider received collateral + full debt");
    }

    function test_ExecuteGuaranteeOnDefaultPaysPayedPlusCollateral() public {
        vm.prank(client);
        uint256 paymentId = paymentContract.createPayment(block.timestamp + 1 hours, 1 ether, provider, AGREEMENT_CID);

        // Client partially pays 0.2 ETH; guarantor posts 0.5 ETH
        vm.prank(client);
        paymentContract.pay{value: 0.2 ether}(paymentId);
        vm.prank(guarantor);
        paymentContract.addGuarantor{value: 0.5 ether}(paymentId);

        vm.prank(provider);
        paymentContract.submitDeliverable(paymentId, DELIVERABLE_CID);

        // Cannot execute before dueTime
        vm.prank(provider);
        vm.expectRevert(abi.encodeWithSelector(PaymentErrors.UnmaturedPayment.selector, block.timestamp + 1 hours));
        paymentContract.executeGuarantee(paymentId);

        vm.warp(block.timestamp + 2 hours);

        uint256 balBefore = provider.balance;
        vm.prank(provider);
        paymentContract.executeGuarantee(paymentId);

        assertEq(provider.balance - balBefore, 0.5 ether, "Provider receives payed + guarantor_amount");
        vm.prank(client);
        paymentContract.pay{value: 0.8 ether}(paymentId);

        vm.prank(provider);
        paymentContract.claim(paymentId);

        assertEq(provider.balance - balBefore, 1.5 ether, "Provider receives payed + guarantor_amount");
        (,,,,,,,,, bool claimed,,,,,) = paymentContract.payments(paymentId);
        assertTrue(claimed, "Payment closed after executeGuarantee");
        assertEq(address(paymentContract).balance, 0);
    }

    function test_ExecuteGuaranteeBlockedOnDisputedPayment() public {
        vm.prank(client);
        uint256 paymentId = paymentContract.createPayment(block.timestamp + 1 hours, 1 ether, provider, AGREEMENT_CID);

        vm.prank(guarantor);
        paymentContract.addGuarantor{value: 0.3 ether}(paymentId);
        vm.prank(provider);
        paymentContract.submitDeliverable(paymentId, DELIVERABLE_CID);

        // Debtor pays 100% and opens dispute
        vm.prank(client);
        paymentContract.disputePayment{value: 1 ether}(paymentId);

        vm.warp(block.timestamp + 2 hours);

        // Beneficiary CANNOT executeGuarantee on a paid/disputed payment!
        vm.prank(provider);
        vm.expectRevert(abi.encodeWithSelector(PaymentErrors.Payed.selector, paymentId));
        paymentContract.executeGuarantee(paymentId);

        // Guarantor CAN withdraw collateral because debtor paid 100%
        uint256 guarBalBefore = guarantor.balance;
        vm.prank(guarantor);
        paymentContract.withdrawGuarantee(paymentId);
        assertEq(guarantor.balance - guarBalBefore, 0.3 ether);
    }

    function test_WithdrawGuaranteePullRefundAndDoSResistance() public {
        vm.prank(client);
        uint256 paymentId = paymentContract.createPayment(block.timestamp + 1 hours, 1 ether, provider, AGREEMENT_CID);

        // Malicious reverting contract deposits 1 wei as guarantor
        RevertingGuarantor attacker = new RevertingGuarantor();
        vm.deal(address(attacker), 1 ether);
        attacker.depositGuarantee{value: 1 wei}(paymentContract, paymentId);

        // Debtor pays & provider delivers and claims -> MUST SUCCEED despite reverting guarantor!
        vm.prank(client);
        paymentContract.pay{value: 1 ether}(paymentId);
        vm.prank(provider);
        paymentContract.submitDeliverable(paymentId, DELIVERABLE_CID);

        vm.warp(block.timestamp + 2 hours);
        uint256 balBefore = provider.balance;
        vm.prank(provider);
        paymentContract.claim(paymentId);
        assertEq(provider.balance - balBefore, 1 ether, "Reverting guarantor must not DoS claim()");
    }

    function test_AddGuarantorGuards() public {
        vm.prank(client);
        uint256 paymentId = paymentContract.createPayment(block.timestamp + 1 hours, 1 ether, provider, AGREEMENT_CID);

        // Beneficiary cannot be guarantor
        vm.prank(provider);
        vm.expectRevert(PaymentErrors.InvalidGuarantor.selector);
        paymentContract.addGuarantor{value: 0.1 ether}(paymentId);

        // Zero value reverts
        vm.prank(guarantor);
        vm.expectRevert(PaymentErrors.ZeroGuaranteeAmount.selector);
        paymentContract.addGuarantor{value: 0}(paymentId);

        // Past dueTime reverts NotInTime
        vm.warp(block.timestamp + 2 hours);
        vm.prank(guarantor);
        vm.expectRevert(PaymentErrors.NotInTime.selector);
        paymentContract.addGuarantor{value: 0.1 ether}(paymentId);
    }

    // =========================================================================
    // Garante designado por el deudor
    // =========================================================================

    event GuarantorDesignated(uint256 indexed paymentId, address indexed debtor, address indexed guarantor);

    function test_CreatePaymentWithGuarantorStoresDesignation() public {
        vm.expectEmit(false, true, true, false);
        emit GuarantorDesignated(0, client, guarantor);
        vm.prank(client);
        uint256 paymentId = paymentContract.createPaymentWithGuarantor(
            block.timestamp + 1 hours, 1 ether, provider, AGREEMENT_CID, guarantor
        );
        assertEq(paymentContract.designatedGuarantor(paymentId), guarantor);

        // Solo el designado puede depositar la garantia
        vm.prank(thirdParty);
        vm.expectRevert(abi.encodeWithSelector(PaymentErrors.NotDesignatedGuarantor.selector, thirdParty, paymentId));
        paymentContract.addGuarantor{value: 0.5 ether}(paymentId);

        vm.prank(guarantor);
        paymentContract.addGuarantor{value: 0.5 ether}(paymentId);
        (,,,,,,,,,,,,, address g, uint256 gAmount) = paymentContract.payments(paymentId);
        assertEq(g, guarantor);
        assertEq(gAmount, 0.5 ether);
    }

    function test_CreatePaymentWithGuarantorRevertsOnInvalidGuarantor() public {
        vm.startPrank(client);
        vm.expectRevert(PaymentErrors.InvalidGuarantor.selector);
        paymentContract.createPaymentWithGuarantor(block.timestamp + 1 hours, 1 ether, provider, AGREEMENT_CID, address(0));
        vm.expectRevert(PaymentErrors.InvalidGuarantor.selector);
        paymentContract.createPaymentWithGuarantor(block.timestamp + 1 hours, 1 ether, provider, AGREEMENT_CID, provider);
        vm.expectRevert(PaymentErrors.NotInTime.selector);
        paymentContract.createPaymentWithGuarantor(block.timestamp, 1 ether, provider, AGREEMENT_CID, guarantor);
        vm.stopPrank();
    }

    function test_DebtorCanBeOwnDesignatedGuarantor() public {
        vm.startPrank(client);
        uint256 paymentId = paymentContract.createPaymentWithGuarantor(
            block.timestamp + 1 hours, 1 ether, provider, AGREEMENT_CID, client
        );
        paymentContract.addGuarantor{value: 0.2 ether}(paymentId);
        vm.stopPrank();
        (,,,,,,,,,,,,, address g,) = paymentContract.payments(paymentId);
        assertEq(g, client);
    }

    function test_DesignateGuarantorChangeAndCancel() public {
        vm.prank(client);
        uint256 paymentId = paymentContract.createPayment(block.timestamp + 1 hours, 1 ether, provider, AGREEMENT_CID);

        // Solo el deudor puede designar
        vm.prank(thirdParty);
        vm.expectRevert(abi.encodeWithSelector(PaymentErrors.NotYourDebt.selector, thirdParty, paymentId));
        paymentContract.designateGuarantor(paymentId, guarantor);

        vm.prank(client);
        paymentContract.designateGuarantor(paymentId, thirdParty);
        vm.prank(client);
        paymentContract.designateGuarantor(paymentId, guarantor);
        assertEq(paymentContract.designatedGuarantor(paymentId), guarantor);

        vm.prank(thirdParty);
        vm.expectRevert(abi.encodeWithSelector(PaymentErrors.NotDesignatedGuarantor.selector, thirdParty, paymentId));
        paymentContract.addGuarantor{value: 0.1 ether}(paymentId);

        // Cancelar la designacion vuelve a abrir el pago a cualquier garante
        vm.prank(client);
        paymentContract.designateGuarantor(paymentId, address(0));
        assertEq(paymentContract.designatedGuarantor(paymentId), address(0));
        vm.prank(thirdParty);
        paymentContract.addGuarantor{value: 0.1 ether}(paymentId);
    }

    function test_DesignateGuarantorGuards() public {
        vm.prank(client);
        uint256 paymentId = paymentContract.createPayment(block.timestamp + 1 hours, 1 ether, provider, AGREEMENT_CID);

        // El beneficiario no puede ser garante
        vm.prank(client);
        vm.expectRevert(PaymentErrors.InvalidGuarantor.selector);
        paymentContract.designateGuarantor(paymentId, provider);

        // Con garante ya depositado no se puede cambiar la designacion
        vm.prank(guarantor);
        paymentContract.addGuarantor{value: 0.1 ether}(paymentId);
        vm.prank(client);
        vm.expectRevert(abi.encodeWithSelector(PaymentErrors.GuarantorAlreadyAssigned.selector, paymentId));
        paymentContract.designateGuarantor(paymentId, thirdParty);

        // Pago completamente fondeado: ya no admite designacion
        vm.prank(client);
        uint256 paidId = paymentContract.createPayment(block.timestamp + 1 hours, 1 ether, provider, AGREEMENT_CID);
        vm.prank(client);
        paymentContract.pay{value: 1 ether}(paidId);
        vm.prank(client);
        vm.expectRevert(PaymentErrors.PaymentAlreadySettled.selector);
        paymentContract.designateGuarantor(paidId, guarantor);

        // Vencido: ya no admite designacion
        vm.prank(client);
        uint256 lateId = paymentContract.createPayment(block.timestamp + 1 hours, 1 ether, provider, AGREEMENT_CID);
        vm.warp(block.timestamp + 2 hours);
        vm.prank(client);
        vm.expectRevert(PaymentErrors.NotInTime.selector);
        paymentContract.designateGuarantor(lateId, guarantor);
    }

    function test_DesignatedGuaranteeExecutedOnDefault() public {
        vm.prank(client);
        uint256 paymentId = paymentContract.createPaymentWithGuarantor(
            block.timestamp + 1 hours, 1 ether, provider, AGREEMENT_CID, guarantor
        );
        vm.prank(guarantor);
        paymentContract.addGuarantor{value: 0.4 ether}(paymentId);
        vm.prank(provider);
        paymentContract.submitDeliverable(paymentId, DELIVERABLE_CID);

        vm.warp(block.timestamp + 2 hours);
        uint256 balBefore = provider.balance;
        vm.prank(provider);
        paymentContract.executeGuarantee(paymentId);
        assertEq(provider.balance - balBefore, 0.4 ether);
    }
}
