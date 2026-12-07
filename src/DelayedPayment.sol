//SPDX-License-Identifier: MIT
pragma solidity ^0.8.34;


/*
    @dev error interface for DelayPayment contract.
*/
interface PaymentErrors {

    //Payments should not be overpayed
    error OverpaymentError(uint256 amount, uint256 owed);
    error UnderpaymentError(uint256 amount, uint256 owed);

    //Payments that can't yet be reclaimed
    error UnmaturedPayment(uint256 dueTime);

    //Payments that can be claimed but remain unpayed
    error Unpayed(uint256 paymentId);

    //Payment that has already been payed
    error Payed(uint256 paymentId);

    //A slash debtor can't generate new Payments until it pays it's own debts
    error SlashedDebtor(address _debtor);

    //Someone that hasn't the right to claim a payment can't do certain actions
    error NotBeneficiary(address caller, uint256 paymentId);

    error NotYourDebt(address caller, uint256 paymentId);

    error DeliverableMissing(uint256 paymentId);

    error NotApproved(uint256 paymentId);

    error DeliverableFound(uint256 paymentId, string deliverableCID);

    error DisputedPayment(uint256 paymentId);

    error NotInTime();

    error PaymentNotFound(uint256 paymentId);

    error AlreadyClaimed(uint256 paymentId);

    error InvalidAmount();

    error InvalidBeneficiary();

    error InvalidCID();

    error AlreadySlashed(uint256 paymentId);

    error AlreadyApproved(uint256 paymentId);

    error NotDisputed(uint256 paymentId);

    error SamePayment();

    error PaymentAlreadyLinked(uint256 paymentId);

    error PaymentNotEligibleForCrossPay(uint256 paymentId);

    //Guarantor errors
    error GuarantorAlreadyAssigned(uint256 paymentId);

    error InvalidGuarantor();

    error NoGuarantor(uint256 paymentId);

    error PaymentAlreadySettled();

    error ZeroGuaranteeAmount();
}

contract DelayPayment {

    struct Payment {
        address debtor;
        address beneficiary;
        uint256 amount;
        uint256 payed;
        uint48 dueTime;

        //IPFS variables
        string agreementCID;
        string deliverableCID;

        bool approved;
        bool disputed;
        bool claimed;
        bool wasSlashed;

        //Cross-debt links (0 = unlinked)
        uint256 paidWithPaymentId;
        uint256 paysPaymentId;

        //Guarantor (address(0) = no guarantor)
        address guarantor;
        uint256 guarantor_amount;
    }

    event NewPayment(address indexed _beneficiary, address indexed _debtor, uint256 indexed _id);
    event PaymentFunded(uint256 indexed _paymentId, address indexed _debtor, uint256 _amountAdded, uint256 _totalPayed);
    event DeliverableSubmitted(uint256 indexed _paymentId, string deliverableCID);
    event PaymentApproved(uint256 indexed _paymentId, address indexed _debtor, address indexed _beneficiary);
    event SplitPayment(uint256 indexed _paymentId, uint256 indexed _splittedId, address indexed _debtor, uint256 _amount);
    event MilestoneApproved(uint256 indexed originalPaymentId, uint256 indexed milestonePaymentId, uint256 amount, string deliverableCID);
    event PaymentClaimed(uint256 indexed _paymentId, address indexed _beneficiary, uint256 _amount);
    event SlashedPayer(address indexed _payer, uint256 indexed _id);
    event DisputedPayment(uint256 indexed paymentId, address indexed beneficiary);
    event UndisputedPayment(uint256 indexed paymentId, address indexed beneficiary);
    event CrossDebtSettled(uint256 indexed _withId, uint256 indexed _settledPaymentId, uint256 indexed _linkedPaymentId, address _newBeneficiary);

    //Guarantor events
    event GuarantorAssigned(uint256 indexed paymentId, address indexed guarantor, uint256 amount);
    event GuaranteeRefunded(uint256 indexed paymentId, address indexed guarantor, uint256 amount);
    event GuaranteeExecuted(uint256 indexed paymentId, address indexed guarantor, address indexed claimant, uint256 amount);
    event DisputeSettled(uint256 indexed paymentId, address indexed claimant, uint256 totalAmount);

    mapping(uint256 => Payment) public payments;
    mapping(address => uint256 slashedPayments) public slashed;

    //Used to generate unique IDs for the different payments
    uint256 private counter;

    constructor() payable {
        counter = 0;
    }

    /*
        @dev checks that _paymentId exists.
    */
    modifier paymentExists(uint256 _paymentId) {
        if (payments[_paymentId].debtor == address(0)) {
            revert PaymentErrors.PaymentNotFound(_paymentId);
        }
        _;
    }

    /*
        @dev checks that _paymentId has not been claimed/settled yet.
    */
    modifier notClaimed(uint256 _paymentId) {
        if (payments[_paymentId].claimed) {
            revert PaymentErrors.AlreadyClaimed(_paymentId);
        }
        _;
    }

    /*
        @dev checks that _debtor has no unpayed debts.
    */
    modifier unslashed(address _debtor) {
        if (slashed[_debtor] > 0) {
            revert PaymentErrors.SlashedDebtor(_debtor);
        }
        _;
    }

    /*
        @dev checks that _beneficiary is the receiver of the payment
    */
    modifier isBeneficiary(address _ben, uint256 _paymentId) {
        if (payments[_paymentId].debtor == address(0)) {
            revert PaymentErrors.PaymentNotFound(_paymentId);
        }
        if (payments[_paymentId].beneficiary != _ben) {
            revert PaymentErrors.NotBeneficiary(_ben,_paymentId);
        }
        _;
    }

    /*
        @dev creates a payment and emits a NewPayment event
        The Payment is initialized with the given agreementCID, no deliverableCID,
        and approved/disputed/claimed/wasSlashed set to false.
    */
    function _createPayment(address _debtor, uint256 _dueTime, uint256 _amount, address _beneficiary, string memory _agreementCID) private returns(uint256 id) {
        if (_amount == 0) {
            revert PaymentErrors.InvalidAmount();
        }
        if (_beneficiary == address(0)) {
            revert PaymentErrors.InvalidBeneficiary();
        }
        if (bytes(_agreementCID).length == 0) {
            revert PaymentErrors.InvalidCID();
        }
        uint256 _id = uint256(keccak256(abi.encodePacked(_debtor, counter)));
        counter += 1;
        if (_id == 0) {
            _id = uint256(keccak256(abi.encodePacked(_debtor, counter)));
            counter += 1;
        }
        Payment storage p = payments[_id];
        p.debtor = _debtor;
        p.beneficiary = _beneficiary;
        p.amount = _amount;
        p.dueTime = uint48(_dueTime);
        p.agreementCID = _agreementCID;
        emit NewPayment(_beneficiary, _debtor, _id);
        return _id;
    }

    /*
        @dev creates a new payment commitment

        - Arguments:
            - _dueTime represents the timestamp after which the payment can be reclaimed
            - _amount represents the total Wei that should be payed by the creator of the payment
            - _beneficiary represents the address that will be able to reclaim the payment
            - _agreementCID represents the IPFS CID of the service agreement
        - Requirements:
            - The address creating the payment must have no slashed payments
            - _dueTime must be strictly in the future
    */
    function createPayment(uint256 _dueTime, uint256 _amount, address _beneficiary, string calldata _agreementCID) public unslashed(msg.sender) returns(uint256 id) {
        if (_dueTime <= block.timestamp) {
            revert PaymentErrors.NotInTime();
        }
        return _createPayment(msg.sender, _dueTime, _amount, _beneficiary, _agreementCID);
    }

    /*
        @dev reduces the amount owed on Payment[_paymentId] and creates a new
        payment with the given amount and beneficiary.

        - Arguments
            - _paymentId is the Id of the payment to be split
            - _amount is the amount to be used to create a new payment
            - _newBeneficiary is the beneficiary of the newly created split payment
    */
    function _splitPayment(uint256 _paymentId, uint256 _amount, address _newBeneficiary) internal paymentExists(_paymentId) notClaimed(_paymentId) returns(uint256) {
        Payment storage _original = payments[_paymentId];
        address _owner = _original.debtor;
        if (_original.disputed) {
            revert PaymentErrors.DisputedPayment(_paymentId);
        }
        if (_amount == 0) {
            revert PaymentErrors.InvalidAmount();
        }
        if (_amount > _original.amount) {
            revert PaymentErrors.OverpaymentError(_amount, _original.amount);
        }
        uint256 newId = _createPayment(_owner, _original.dueTime, _amount, _newBeneficiary, _original.agreementCID);
        _original.amount = _original.amount - _amount;
        emit SplitPayment(_paymentId, newId, _owner, _amount);
        return newId;
    }


    /*
        @dev pays one payment with another

        - Arguments:
            - _withId is the Id of the payment to be used to cancel _paymentId
            - _paymentId is the ID of the payment to be payed

        - Requirements:
            - Payment[_withId].dueTime <= Payment[_paymentId].dueTime
            - Payment[_withId].amount >= Payment[_paymentId].amount
            - msg.sender must be the beneficiary of Payment[_withId]
            - msg.sender must be the owner of Payment[_paymentId]
    */
    function payWithPayment(uint256 _withId, uint256 _paymentId)
        external
        paymentExists(_paymentId)
        notClaimed(_paymentId)
        paymentExists(_withId)
        notClaimed(_withId)
        returns (uint256 linkedPaymentId)
    {
        if (_withId == _paymentId) {
            revert PaymentErrors.SamePayment();
        }
        Payment storage _payment = payments[_paymentId];
        Payment storage _with = payments[_withId];

        if (msg.sender != _payment.debtor) {
            revert PaymentErrors.NotYourDebt(msg.sender, _paymentId);
        }
        if (msg.sender != _with.beneficiary) {
            revert PaymentErrors.NotBeneficiary(msg.sender, _withId);
        }
        if (_payment.disputed) {
            revert PaymentErrors.DisputedPayment(_paymentId);
        }
        if (_with.disputed) {
            revert PaymentErrors.DisputedPayment(_withId);
        }
        if (_payment.paidWithPaymentId != 0) {
            revert PaymentErrors.PaymentAlreadyLinked(_paymentId);
        }
        if (_with.paysPaymentId != 0) {
            revert PaymentErrors.PaymentAlreadyLinked(_withId);
        }

        // UC6: receivable must be in time (dueTime <= target dueTime and not expired) OR already fully paid & unclaimed
        bool inTime = _with.dueTime >= block.timestamp && _with.dueTime <= _payment.dueTime;
        bool alreadyPaidUnclaimed = _with.payed >= _with.amount && !_with.claimed;
        if (!inTime && !alreadyPaidUnclaimed) {
            revert PaymentErrors.PaymentNotEligibleForCrossPay(_withId);
        }

        uint256 targetAmount = _payment.amount;
        if (_with.amount < targetAmount) {
            revert PaymentErrors.UnderpaymentError(targetAmount, _with.amount);
        }

        address targetBeneficiary = _payment.beneficiary;
        if (_with.amount > targetAmount) {
            uint256 fundedPortion = _with.payed >= targetAmount ? targetAmount : _with.payed;
            _with.payed -= fundedPortion;
            linkedPaymentId = _splitPayment(_withId, targetAmount, targetBeneficiary);
            Payment memory linked = payments[linkedPaymentId];
            linked.payed = fundedPortion;
            linked.approved = _with.approved;
            linked.deliverableCID = _with.deliverableCID;
            payments[linkedPaymentId] = linked;
        } else {
            linkedPaymentId = _withId;
            _with.beneficiary = targetBeneficiary;
        }

        // Link both payments and mark the settled debt as claimed
        payments[linkedPaymentId].paysPaymentId = _paymentId;
        _payment.paidWithPaymentId = linkedPaymentId;
        _payment.claimed = true;

        if (_payment.wasSlashed && slashed[msg.sender] > 0) {
            slashed[msg.sender] -= 1;
        }

        uint256 refundAmount = _payment.payed;
        if (refundAmount > 0) {
            _payment.payed = 0;
            (bool success, ) = msg.sender.call{value: refundAmount}("");
            require(success);
        }

        // The settled debt no longer needs backing: return the guarantee (if any)
        _refundGuarantee(_paymentId);

        emit CrossDebtSettled(_withId, _paymentId, linkedPaymentId, targetBeneficiary);
        return linkedPaymentId;
    }

    /*
        @dev pays an amount to a given payment

        - Arguments
            - _paymentId is the payment into which the funds will be poured
            - msg.value will be used as the payed amount

        - Requirements
            - amount payed must be <= than Payment.amount-Payment.payed
            - _paymentId must exist

    */
    function pay(uint256 _paymentId) public payable paymentExists(_paymentId) notClaimed(_paymentId) {
        Payment storage payment = payments[_paymentId];
        if (payment.debtor != msg.sender) {
            revert PaymentErrors.NotYourDebt(msg.sender,_paymentId);
        }
        if (msg.value == 0) {
            revert PaymentErrors.InvalidAmount();
        }
        if (msg.value > (payment.amount - payment.payed)) {
            revert PaymentErrors.OverpaymentError(msg.value, payment.amount - payment.payed);
        }

        payment.payed = payment.payed + msg.value;
        emit PaymentFunded(_paymentId, msg.sender, msg.value, payment.payed);
    }


    /*
        @dev reclaims a payment in full

        - Arguments
            - _paymentId is the payment to be reclaimed

        - Requirements
            - Payments[_paymentId] should have been payed
            - Payment.beneficiary must be equal msg.sender
            - _amount must be <= to Payment.payed
    */
    function claim(uint256 _paymentId) public paymentExists(_paymentId) notClaimed(_paymentId) {
        Payment storage payment = payments[_paymentId];
        address _owner = payment.debtor;
        if (payment.beneficiary != msg.sender) {
            revert PaymentErrors.NotBeneficiary(msg.sender, _paymentId);
        }
        if (payment.payed < payment.amount) {
            revert PaymentErrors.Unpayed(_paymentId);
        }
        if (payment.disputed) {
            revert PaymentErrors.DisputedPayment(_paymentId);
        }
        bool delivered = bytes(payment.deliverableCID).length > 0;
        if (payment.approved || (payment.dueTime <= block.timestamp && delivered)) {
            payment.claimed = true;
            if (payment.wasSlashed && slashed[_owner] > 0) {
                slashed[_owner] -= 1;
            }
            (bool success, ) = msg.sender.call{value: payment.amount}("");
            require(success);
            emit PaymentClaimed(_paymentId, msg.sender, payment.amount);

            // Return the guarantee to the guarantor (if any)
            _refundGuarantee(_paymentId);
            return;
        }
        if (payment.dueTime > block.timestamp) {
            revert PaymentErrors.UnmaturedPayment(payment.dueTime);
        }
        revert PaymentErrors.DeliverableMissing(_paymentId);
    }

    /*
        @dev slashes the owner of a payment that was due but remained unpaid

        - Requirements
            - caller must be the beneficiary of _paymentId
            - _paymentId must be past due, unpayed, delivered, undisputed, and not already slashed
    */
    function slashPayer(uint256 _paymentId)
        public
        paymentExists(_paymentId)
        notClaimed(_paymentId)
        isBeneficiary(msg.sender, _paymentId)
    {
        Payment storage _payment = payments[_paymentId];
        if (_payment.wasSlashed) {
            revert PaymentErrors.AlreadySlashed(_paymentId);
        }
        if (_payment.payed == _payment.amount) {
            revert PaymentErrors.Payed(_paymentId);
        }
        if (_payment.dueTime >= block.timestamp) {
            revert PaymentErrors.UnmaturedPayment(_payment.dueTime);
        }
        if (_payment.disputed) {
            revert PaymentErrors.DisputedPayment(_paymentId);
        }
        bool undelivered = bytes(_payment.deliverableCID).length == 0;
        if (undelivered) {
            revert PaymentErrors.DeliverableMissing(_paymentId);
        }
        _payment.wasSlashed = true;
        slashed[_payment.debtor] += 1;
        emit SlashedPayer(_payment.debtor, _paymentId);
    }

    /*
        @dev submits a deliverable to a Payment, setting the corresponding Payment.deliverableCID field
    */
    function submitDeliverable(uint256 _paymentId, string calldata _deliverableCID) external paymentExists(_paymentId) notClaimed(_paymentId) isBeneficiary(msg.sender, _paymentId) {
        if (payments[_paymentId].approved) {
            revert PaymentErrors.AlreadyApproved(_paymentId);
        }
        if (bytes(_deliverableCID).length == 0) {
            revert PaymentErrors.InvalidCID();
        }
        payments[_paymentId].deliverableCID = _deliverableCID;
        emit DeliverableSubmitted(_paymentId, _deliverableCID);
    }

    /*
        @dev allows the debtor to explicitly approve a payment once a deliverable has been submitted,
        enabling early claiming without splitting.
    */
    function approvePayment(uint256 _paymentId) external paymentExists(_paymentId) notClaimed(_paymentId) {
        Payment storage payment = payments[_paymentId];
        if (msg.sender != payment.debtor) {
            revert PaymentErrors.NotYourDebt(msg.sender, _paymentId);
        }
        if (payment.disputed) {
            revert PaymentErrors.DisputedPayment(_paymentId);
        }
        if (payment.approved) {
            revert PaymentErrors.AlreadyApproved(_paymentId);
        }
        if (bytes(payment.deliverableCID).length == 0) {
            revert PaymentErrors.DeliverableMissing(_paymentId);
        }
        payment.approved = true;
        emit PaymentApproved(_paymentId, payment.debtor, payment.beneficiary);
    }

    /*
        @dev the debtor of a payment approves a deliverable and splits the payment for the given amount
        in an approved fashion. Uses existing escrow balance (`payment.payed`) first and requires
        `msg.value` only for any remaining shortfall.
    */
    function splitAndApproveMilestone(uint256 _paymentId, uint256 _amount)
        external
        payable
        paymentExists(_paymentId)
        notClaimed(_paymentId)
        returns (uint256 milestoneId)
    {
        Payment storage payment = payments[_paymentId];
        if (msg.sender != payment.debtor) {
            revert PaymentErrors.NotYourDebt(msg.sender, _paymentId);
        }
        if (payment.disputed) {
            revert PaymentErrors.DisputedPayment(_paymentId);
        }
        if (payment.approved) {
            revert PaymentErrors.AlreadyApproved(_paymentId);
        }
        if (bytes(payment.deliverableCID).length == 0) {
            revert PaymentErrors.DeliverableMissing(_paymentId);
        }
        if (_amount == 0) {
            revert PaymentErrors.InvalidAmount();
        }
        if (_amount > payment.amount) {
            revert PaymentErrors.OverpaymentError(_amount, payment.amount);
        }

        if (msg.value > payment.amount - payment.payed) {
            revert PaymentErrors.OverpaymentError(msg.value, payment.amount - payment.payed);
        }
        uint256 totalFunded = payment.payed + msg.value;
        if (totalFunded < _amount) {
            revert PaymentErrors.Unpayed(_paymentId);
        }

        // If approving 100% of the remaining amount, approve the existing payment in place
        if (_amount == payment.amount) {
            payment.payed = totalFunded;
            if (msg.value > 0) {
                emit PaymentFunded(_paymentId, msg.sender, msg.value, payment.payed);
            }
            payment.approved = true;
            emit MilestoneApproved(_paymentId, _paymentId, _amount, payment.deliverableCID);
            return _paymentId;
        }

        payment.payed = totalFunded - _amount;
        uint256 newId = _splitPayment(_paymentId, _amount, payment.beneficiary);
        Payment storage newPayment = payments[newId];
        newPayment.payed = _amount;
        newPayment.approved = true;
        newPayment.deliverableCID = payment.deliverableCID;
        payment.deliverableCID = "";
        if (msg.value > 0) {
            emit PaymentFunded(newId, msg.sender, msg.value, _amount);
        }
        emit MilestoneApproved(_paymentId, newId, _amount, newPayment.deliverableCID);
        return newId;
    }

    /*
        @dev the debtor can dispute a Payment that has a deliverable in order to stop the payment from happening.
        A payment may only be disputed if the debtor fully pays it (either previously or via msg.value).
    */
    function disputePayment(uint256 _paymentId) external payable paymentExists(_paymentId) notClaimed(_paymentId) {
        Payment storage payment = payments[_paymentId];
        if (payment.debtor != msg.sender) {
            revert PaymentErrors.NotYourDebt(msg.sender, _paymentId);
        }
        if (payment.disputed) {
            revert PaymentErrors.DisputedPayment(_paymentId);
        }
        if (payment.approved) {
            revert PaymentErrors.AlreadyApproved(_paymentId);
        }
        if (bytes(payment.deliverableCID).length == 0) {
            revert PaymentErrors.DeliverableMissing(_paymentId);
        }
        if (msg.value > 0) {
            if (msg.value > payment.amount - payment.payed) {
                revert PaymentErrors.OverpaymentError(msg.value, payment.amount - payment.payed);
            }
            payment.payed += msg.value;
            emit PaymentFunded(_paymentId, msg.sender, msg.value, payment.payed);
        }
        if (payment.payed < payment.amount) {
            revert PaymentErrors.Unpayed(_paymentId);
        }
        payment.disputed = true;
        emit DisputedPayment(_paymentId, payment.beneficiary);
    }

    /*
        @dev reverts the payment dispute status to undisputed
    */
    function undisputePayment(uint256 _paymentId) external paymentExists(_paymentId) notClaimed(_paymentId) {
        Payment storage payment = payments[_paymentId];
        if (payment.debtor != msg.sender) {
            revert PaymentErrors.NotYourDebt(msg.sender, _paymentId);
        }
        if (!payment.disputed) {
            revert PaymentErrors.NotDisputed(_paymentId);
        }
        payment.disputed = false;
        emit UndisputedPayment(_paymentId, payment.beneficiary);
    }

    /*
        @dev assigns a single guarantor to a payment, locking msg.value as the guarantee.

        - Requirements
            - the payment must exist, not be claimed, not be disputed and not be fully paid
            - the payment must not already have a guarantor
            - the guarantor can be neither the debtor nor the beneficiary
            - msg.value must be greater than 0
    */
    function addGuarantor(uint256 _paymentId) external payable paymentExists(_paymentId) notClaimed(_paymentId) {
        Payment storage p = payments[_paymentId];

        if (p.disputed || p.payed == p.amount) {
            revert PaymentErrors.PaymentAlreadySettled();
        }
        if (p.guarantor != address(0)) {
            revert PaymentErrors.GuarantorAlreadyAssigned(_paymentId);
        }
        if (msg.sender == p.debtor || msg.sender == p.beneficiary) {
            revert PaymentErrors.InvalidGuarantor();
        }
        if (msg.value == 0) {
            revert PaymentErrors.ZeroGuaranteeAmount();
        }

        p.guarantor = msg.sender;
        p.guarantor_amount = msg.value;

        emit GuarantorAssigned(_paymentId, msg.sender, msg.value);
    }

    /*
        @dev the beneficiary of a disputed payment executes the guarantee: receives the escrowed
        funds of the payment plus the guarantor's deposit, and the payment is closed.

        - Requirements
            - caller must be the beneficiary of _paymentId
            - the payment must be disputed and have a guarantor
    */
    function executeGuarantee(uint256 _paymentId) external paymentExists(_paymentId) notClaimed(_paymentId) isBeneficiary(msg.sender, _paymentId) {
        Payment storage payment = payments[_paymentId];
        if (!payment.disputed) {
            revert PaymentErrors.NotDisputed(_paymentId);
        }
        if (payment.guarantor == address(0)) {
            revert PaymentErrors.NoGuarantor(_paymentId);
        }

        // Effects before interactions
        payment.claimed = true;
        uint256 escrowed = payment.payed;
        uint256 guarantee = payment.guarantor_amount;
        payment.guarantor_amount = 0;

        if (escrowed > 0) {
            (bool success, ) = msg.sender.call{value: escrowed}("");
            require(success);
        }
        if (guarantee > 0) {
            (bool executed, ) = msg.sender.call{value: guarantee}("");
            require(executed, "Guarantee execution failed");
            emit GuaranteeExecuted(_paymentId, payment.guarantor, msg.sender, guarantee);
        }
        emit DisputeSettled(_paymentId, msg.sender, escrowed + guarantee);
    }

    /*
        @dev returns the deposit to the guarantor of _paymentId, if it has one
    */
    function _refundGuarantee(uint256 _paymentId) internal {
        Payment storage payment = payments[_paymentId];
        uint256 guarantee = payment.guarantor_amount;
        if (payment.guarantor != address(0) && guarantee > 0) {
            payment.guarantor_amount = 0;
            (bool refunded, ) = payment.guarantor.call{value: guarantee}("");
            require(refunded, "Guarantor refund failed");
            emit GuaranteeRefunded(_paymentId, payment.guarantor, guarantee);
        }
    }
}
