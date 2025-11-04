import { loadFixture } from "@nomicfoundation/hardhat-toolbox/network-helpers";
import { expect } from "chai";
import hre from "hardhat";

describe("Campaign", function () {
  // We define a fixture to reuse the same setup in every test.
  async function deployCampaignFixture() {
    // Contracts are deployed using the first signer/account by default
    const [owner, contributor1, contributor2] = await hre.ethers.getSigners();

    // Deploy the Campaign contract
    const Campaign = await hre.ethers.getContractFactory("Campaign");
    const campaign = await Campaign.deploy();

    return { campaign, owner, contributor1, contributor2 };
  }

  describe("Deployment", function () {
    it("Should deploy successfully", async function () {
      const { campaign } = await loadFixture(deployCampaignFixture);
      
      // Check that the contract is deployed and campaignCounter starts at 0
      expect(await campaign.campaignCounter()).to.equal(0);
    });
  });

  describe("Campaign Creation", function () {
    it("Should create a campaign successfully", async function () {
      const { campaign, owner } = await loadFixture(deployCampaignFixture);
      
      const title = "Save the Forest";
      const description = "Help us plant 1000 trees";
      const imageUrl = "https://cloudinary.com/image1.jpg";
      const goalAmount = hre.ethers.parseEther("10"); // 10 ETH goal
      const durationInDays = 30;

      // Create campaign
      await campaign.createCampaign(
        title,
        description,
        imageUrl,
        goalAmount,
        durationInDays
      );

      // Check campaign data
      const campaignData = await campaign.getCampaign(0);
      expect(campaignData.owner).to.equal(owner.address);
      expect(campaignData.title).to.equal(title);
      expect(campaignData.description).to.equal(description);
      expect(campaignData.imageUrl).to.equal(imageUrl);
      expect(campaignData.goalAmount).to.equal(goalAmount);
      expect(campaignData.raisedAmount).to.equal(0);
      expect(campaignData.isActive).to.equal(true);
      expect(campaignData.goalReached).to.equal(false);

      // Check counter incremented
      expect(await campaign.campaignCounter()).to.equal(1);
    });

    it("Should fail with zero goal amount", async function () {
      const { campaign } = await loadFixture(deployCampaignFixture);
      
      await expect(
        campaign.createCampaign("Test", "Description", "image.jpg", 0, 30)
      ).to.be.revertedWith("Goal amount must be greater than 0");
    });

    it("Should fail with zero duration", async function () {
      const { campaign } = await loadFixture(deployCampaignFixture);
      
      await expect(
        campaign.createCampaign("Test", "Description", "image.jpg", hre.ethers.parseEther("1"), 0)
      ).to.be.revertedWith("Duration must be greater than 0");
    });
  });

  describe("Campaign Contributions", function () {
    async function createCampaignFixture() {
      const { campaign, owner, contributor1, contributor2 } = await loadFixture(deployCampaignFixture);
      
      // Create a campaign
      await campaign.createCampaign(
        "Test Campaign",
        "Test Description",
        "test.jpg",
        hre.ethers.parseEther("10"), // 10 ETH goal
        30 // 30 days
      );

      return { campaign, owner, contributor1, contributor2 };
    }

    it("Should allow contributions to active campaign", async function () {
      const { campaign, contributor1 } = await loadFixture(createCampaignFixture);
      
      const contributionAmount = hre.ethers.parseEther("2"); // 2 ETH

      // Make contribution
      await campaign.connect(contributor1).contribute(0, {
        value: contributionAmount
      });

      // Check campaign data updated
      const campaignData = await campaign.getCampaign(0);
      expect(campaignData.raisedAmount).to.equal(contributionAmount);
      expect(campaignData.goalReached).to.equal(false);

      // Check contribution tracking
      expect(await campaign.getContribution(0, contributor1.address)).to.equal(contributionAmount);
    });

    it("Should mark goal as reached when goal amount is met", async function () {
      const { campaign, contributor1, contributor2 } = await loadFixture(createCampaignFixture);
      
      // Contribute exactly the goal amount
      await campaign.connect(contributor1).contribute(0, {
        value: hre.ethers.parseEther("6")
      });
      
      await campaign.connect(contributor2).contribute(0, {
        value: hre.ethers.parseEther("4")
      });

      // Check goal reached
      const campaignData = await campaign.getCampaign(0);
      expect(campaignData.goalReached).to.equal(true);
      expect(campaignData.raisedAmount).to.equal(hre.ethers.parseEther("10"));
    });

    it("Should fail with zero contribution", async function () {
      const { campaign, contributor1 } = await loadFixture(createCampaignFixture);
      
      await expect(
        campaign.connect(contributor1).contribute(0, { value: 0 })
      ).to.be.revertedWith("Contribution must be greater than 0");
    });
  });

  describe("Fund Withdrawal", function () {
    async function createFundedCampaignFixture() {
      const { campaign, owner, contributor1, contributor2 } = await loadFixture(deployCampaignFixture);
      
      // Create a campaign
      await campaign.createCampaign(
        "Test Campaign",
        "Test Description",
        "test.jpg",
        hre.ethers.parseEther("10"), // 10 ETH goal
        30 // 30 days
      );

      // Fund the campaign to reach goal
      await campaign.connect(contributor1).contribute(0, {
        value: hre.ethers.parseEther("6")
      });
      
      await campaign.connect(contributor2).contribute(0, {
        value: hre.ethers.parseEther("4")
      });

      return { campaign, owner, contributor1, contributor2 };
    }

    it("Should allow owner to withdraw when goal is reached", async function () {
      const { campaign, owner } = await loadFixture(createFundedCampaignFixture);
      
      // Withdraw funds
      await campaign.withdrawFunds(0);

      // Check campaign data updated
      const campaignData = await campaign.getCampaign(0);
      expect(campaignData.raisedAmount).to.equal(0);
      expect(campaignData.isActive).to.equal(false);
    });

    it("Should fail if not campaign owner", async function () {
      const { campaign, contributor1 } = await loadFixture(createFundedCampaignFixture);
      
      await expect(
        campaign.connect(contributor1).withdrawFunds(0)
      ).to.be.revertedWith("Only campaign owner can call this");
    });
  });

  describe("View Functions", function () {
    it("Should return all campaigns", async function () {
      const { campaign } = await loadFixture(deployCampaignFixture);
      
      // Create multiple campaigns
      await campaign.createCampaign("Campaign 1", "Desc 1", "img1.jpg", hre.ethers.parseEther("5"), 30);
      await campaign.createCampaign("Campaign 2", "Desc 2", "img2.jpg", hre.ethers.parseEther("8"), 45);
      
      const allCampaigns = await campaign.getAllCampaigns();
      expect(allCampaigns.length).to.equal(2);
      expect(allCampaigns[0].title).to.equal("Campaign 1");
      expect(allCampaigns[1].title).to.equal("Campaign 2");
    });
  });
});
