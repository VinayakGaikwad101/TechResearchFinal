// SPDX-License-Identifier: MIT
// This specifies the license for the contract
pragma solidity ^0.8.19;
// This specifies the Solidity compiler version to use

// Main contract for handling fundraising campaigns
contract Campaign {
    
    // Structure to store all campaign data
    struct CampaignData {
        address payable owner;      // Address of campaign creator (can receive payments)
        string title;               // Campaign title
        string description;         // Campaign description
        string imageUrl;            // URL for campaign image (from Cloudinary)
        uint256 goalAmount;         // Target amount to raise (in wei)
        uint256 raisedAmount;       // Current amount raised (in wei)
        uint256 deadline;           // Campaign end time (timestamp)
        bool isActive;              // Whether campaign is still accepting contributions
        bool goalReached;           // Whether the goal amount has been reached
    }
    
    // Mapping to store campaigns by ID
    mapping(uint256 => CampaignData) public campaigns;
    
    // Mapping to track how much each address contributed to each campaign
    // campaignId => contributor address => contribution amount
    mapping(uint256 => mapping(address => uint256)) public contributions;
    
    // Mapping to store list of contributors for each campaign
    // campaignId => array of contributor addresses
    mapping(uint256 => address[]) public contributors;
    
    // Counter to assign unique IDs to campaigns
    uint256 public campaignCounter;
    
    // Event emitted when a new campaign is created
    event CampaignCreated( 
        uint256 indexed campaignId,     // Campaign ID (indexed for filtering)
        address indexed owner,         // Campaign owner address
        string title,                  // Campaign title
        uint256 goalAmount,           // Goal amount
        uint256 deadline              // Campaign deadline
    );
    
    // Event emitted when someone contributes to a campaign
    event ContributionMade(
        uint256 indexed campaignId,    // Campaign ID
        address indexed contributor,   // Contributor address
        uint256 amount                // Contribution amount
    );
    
    // Event emitted when campaign owner withdraws funds
    event FundsWithdrawn(
        uint256 indexed campaignId,    // Campaign ID
        address indexed owner,         // Owner address
        uint256 amount                // Amount withdrawn
    );
    
    // Event emitted when campaign is cancelled
    event CampaignCancelled(
        uint256 indexed campaignId,    // Campaign ID
        address indexed owner          // Owner address
    );
    
    // Modifier to ensure only campaign owner can call certain functions
    modifier onlyOwner(uint256 _campaignId) {
        require(campaigns[_campaignId].owner == msg.sender, "Only campaign owner can call this");
        _; // Continue with function execution
    }
    
    // Modifier to check if campaign exists
    modifier campaignExists(uint256 _campaignId) {
        require(_campaignId < campaignCounter, "Campaign does not exist");
        _; // Continue with function execution
    }
    
    // Modifier to check if campaign is active and not expired
    modifier campaignActive(uint256 _campaignId) {
        require(campaigns[_campaignId].isActive, "Campaign is not active");
        require(block.timestamp < campaigns[_campaignId].deadline, "Campaign deadline has passed");
        _; // Continue with function execution
    }
    
    // Function to create a new campaign
    function createCampaign(
        string memory _title,           // Campaign title
        string memory _description,     // Campaign description
        string memory _imageUrl,        // Image URL from Cloudinary
        uint256 _goalAmount,           // Target amount in wei
        uint256 _durationInDays        // Campaign duration in days
    ) external returns (uint256) {     // Returns the new campaign ID
        
        // Validate input parameters
        require(_goalAmount > 0, "Goal amount must be greater than 0");
        require(_durationInDays > 0, "Duration must be greater than 0");
        
        // Calculate deadline (current time + duration in seconds)
        uint256 deadline = block.timestamp + (_durationInDays * 1 days);
        
        // Create new campaign and store in mapping
        campaigns[campaignCounter] = CampaignData({
            owner: payable(msg.sender),    // Set caller as owner
            title: _title,
            description: _description,
            imageUrl: _imageUrl,
            goalAmount: _goalAmount,
            raisedAmount: 0,               // Start with 0 raised
            deadline: deadline,
            isActive: true,                // Campaign starts active
            goalReached: false             // Goal not reached initially
        });
        
        // Emit event for frontend to listen to
        emit CampaignCreated(campaignCounter, msg.sender, _title, _goalAmount, deadline);
        
        // Increment counter for next campaign
        campaignCounter++;
        
        // Return the ID of the newly created campaign
        return campaignCounter - 1;
    }
    
    // Function for users to contribute to a campaign
    function contribute(uint256 _campaignId) 
        external                        // Can be called by anyone
        payable                         // Function can receive Ether
        campaignExists(_campaignId)     // Check campaign exists
        campaignActive(_campaignId)     // Check campaign is active
    {
        // Ensure contribution amount is greater than 0
        require(msg.value > 0, "Contribution must be greater than 0");
        
        // Get reference to campaign data
        CampaignData storage campaign = campaigns[_campaignId];
        
        // If this is contributor's first contribution, add to contributors list
        if (contributions[_campaignId][msg.sender] == 0) {
            contributors[_campaignId].push(msg.sender);
        }
        
        // Update contribution tracking
        contributions[_campaignId][msg.sender] += msg.value;
        
        // Update total raised amount
        campaign.raisedAmount += msg.value;
        
        // Check if goal has been reached
        if (campaign.raisedAmount >= campaign.goalAmount) {
            campaign.goalReached = true;
        }
        
        // Emit contribution event
        emit ContributionMade(_campaignId, msg.sender, msg.value);
    }
    
    // Function for campaign owner to withdraw raised funds
    function withdrawFunds(uint256 _campaignId) 
        external                        // Can be called externally
        campaignExists(_campaignId)     // Check campaign exists
        onlyOwner(_campaignId)          // Only campaign owner can call
    {
        // Get reference to campaign data
        CampaignData storage campaign = campaigns[_campaignId];
        
        // Ensure there are funds to withdraw
        require(campaign.raisedAmount > 0, "No funds to withdraw");
        
        // Can only withdraw if goal reached OR deadline passed
        require(
            campaign.goalReached || block.timestamp >= campaign.deadline,
            "Can only withdraw if goal reached or deadline passed"
        );
        
        // Store amount to withdraw
        uint256 amount = campaign.raisedAmount;
        
        // Reset raised amount to prevent re-entrancy attacks
        campaign.raisedAmount = 0;
        
        // Deactivate campaign
        campaign.isActive = false;
        
        // Transfer funds to campaign owner
        campaign.owner.transfer(amount);
        
        // Emit withdrawal event
        emit FundsWithdrawn(_campaignId, msg.sender, amount);
    }
    
    // Function for campaign owner to cancel campaign
    function cancelCampaign(uint256 _campaignId) 
        external                        // Can be called externally
        campaignExists(_campaignId)     // Check campaign exists
        onlyOwner(_campaignId)          // Only campaign owner can call
    {
        // Get reference to campaign data
        CampaignData storage campaign = campaigns[_campaignId];
        
        // Can only cancel active campaigns
        require(campaign.isActive, "Campaign is already inactive");
        
        // Cannot cancel if goal already reached
        require(!campaign.goalReached, "Cannot cancel campaign that reached its goal");
        
        // Deactivate campaign
        campaign.isActive = false;
        
        // If there are any contributions, refund them
        if (campaign.raisedAmount > 0) {
            address[] memory campaignContributors = contributors[_campaignId];
            
            // Refund all contributors
            for (uint256 i = 0; i < campaignContributors.length; i++) {
                address contributor = campaignContributors[i];
                uint256 contributionAmount = contributions[_campaignId][contributor];
                
                if (contributionAmount > 0) {
                    // Reset contribution to prevent re-entrancy
                    contributions[_campaignId][contributor] = 0;
                    
                    // Refund the contributor
                    payable(contributor).transfer(contributionAmount);
                }
            }
            
            // Reset raised amount
            campaign.raisedAmount = 0;
        }
        
        // Emit cancellation event
        emit CampaignCancelled(_campaignId, msg.sender);
    }
    
    // Function to get campaign details
    function getCampaign(uint256 _campaignId) 
        external                        // Can be called externally
        view                           // Read-only function (doesn't modify state)
        campaignExists(_campaignId)     // Check campaign exists
        returns (CampaignData memory)   // Returns campaign data
    {
        return campaigns[_campaignId];
    }
    
    // Function to get all campaigns
    function getAllCampaigns() external view returns (CampaignData[] memory) {
        // Create array to hold all campaigns
        CampaignData[] memory allCampaigns = new CampaignData[](campaignCounter);
        
        // Loop through all campaigns and add to array
        for (uint256 i = 0; i < campaignCounter; i++) {
            allCampaigns[i] = campaigns[i];
        }
        
        return allCampaigns;
    }
    
    // Function to get list of contributors for a campaign
    function getContributors(uint256 _campaignId) 
        external 
        view 
        campaignExists(_campaignId) 
        returns (address[] memory) 
    {
        return contributors[_campaignId];
    }
    
    // Function to get how much a specific address contributed
    function getContribution(uint256 _campaignId, address _contributor) 
        external 
        view 
        campaignExists(_campaignId) 
        returns (uint256) 
    {
        return contributions[_campaignId][_contributor];
    }
}
