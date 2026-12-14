// SPDX-License-Identifier: MIT
pragma solidity ^0.8.24;

/// @notice 教学合约。一个地址在每个提案中有一票，选票公开。
contract QuorumVoting {
    enum Choice { Yes, No, Abstain } // 编号依次为 0、1、2

    struct Proposal {
        string title;
        address author;
        uint256 deadline;
        uint256 yes;
        uint256 no;
        uint256 abstain;
    }

    uint256 public proposalCount;
    mapping(uint256 => Proposal) public proposals;
    // 先按提案编号查找，再按投票地址查找。未写入过的 bool 默认为 false。
    mapping(uint256 => mapping(address => bool)) public hasVoted;

    event ProposalCreated(uint256 indexed id, address indexed author, string title, uint256 deadline);
    event Voted(uint256 indexed id, address indexed voter, Choice choice);

    function createProposal(string calldata title, uint256 durationSeconds)
        external returns (uint256 id)
    {
        require(bytes(title).length > 0, "Empty title");
        require(durationSeconds > 0, "Invalid duration");

        id = ++proposalCount;
        Proposal storage p = proposals[id];
        p.title = title;
        p.author = msg.sender;
        p.deadline = block.timestamp + durationSeconds;
        emit ProposalCreated(id, msg.sender, title, p.deadline);
    }

    function vote(uint256 id, Choice choice) external {
        require(id > 0 && id <= proposalCount, "Unknown proposal");
        Proposal storage p = proposals[id];
        require(block.timestamp < p.deadline, "Voting closed");
        require(!hasVoted[id][msg.sender], "Already voted");

        hasVoted[id][msg.sender] = true;
        if (choice == Choice.Yes) {
            p.yes++;
        } else if (choice == Choice.No) {
            p.no++;
        } else {
            p.abstain++;
        }
        emit Voted(id, msg.sender, choice);
    }
}
