import { loadFixture } from "@nomicfoundation/hardhat-toolbox/network-helpers";
import { expect } from "chai";
import hre from "hardhat";

describe("Marketplace", function () {
  // We define a fixture to reuse the same setup in every test.
  async function deployMarketplaceFixture() {
    // Contracts are deployed using the first signer/account by default
    const [owner, seller, buyer, buyer2] = await hre.ethers.getSigners();

    // Deploy the Marketplace contract
    const Marketplace = await hre.ethers.getContractFactory("Marketplace");
    const marketplace = await Marketplace.deploy();

    return { marketplace, owner, seller, buyer, buyer2 };
  }

  describe("Deployment", function () {
    it("Should deploy successfully", async function () {
      const { marketplace, owner } = await loadFixture(deployMarketplaceFixture);
      
      // Check that the contract is deployed and productCounter starts at 0
      expect(await marketplace.productCounter()).to.equal(0);
      
      // Check that platform owner is set correctly
      expect(await marketplace.platformOwner()).to.equal(owner.address);
      
      // Check default platform fee
      expect(await marketplace.platformFeePercent()).to.equal(250); // 2.5%
    });
  });

  describe("Product Listing", function () {
    it("Should list a product successfully", async function () {
      const { marketplace, seller } = await loadFixture(deployMarketplaceFixture);
      
      const title = "iPhone 15 Pro";
      const description = "Brand new iPhone 15 Pro, 256GB";
      const imageUrl = "https://cloudinary.com/iphone.jpg";
      const price = hre.ethers.parseEther("1"); // 1 ETH

      // List product
      await marketplace.connect(seller).listProduct(
        title,
        description,
        imageUrl,
        price
      );

      // Check product data
      const product = await marketplace.getProduct(0);
      expect(product.id).to.equal(0);
      expect(product.seller).to.equal(seller.address);
      expect(product.buyer).to.equal("0x0000000000000000000000000000000000000000"); // Zero address
      expect(product.title).to.equal(title);
      expect(product.description).to.equal(description);
      expect(product.imageUrl).to.equal(imageUrl);
      expect(product.price).to.equal(price);
      expect(product.status).to.equal(0); // Available
      expect(product.soldAt).to.equal(0);

      // Check counter incremented
      expect(await marketplace.productCounter()).to.equal(1);
    });

    it("Should fail with zero price", async function () {
      const { marketplace, seller } = await loadFixture(deployMarketplaceFixture);
      
      await expect(
        marketplace.connect(seller).listProduct("Test", "Description", "image.jpg", 0)
      ).to.be.revertedWith("Price must be greater than 0");
    });

    it("Should fail with empty title", async function () {
      const { marketplace, seller } = await loadFixture(deployMarketplaceFixture);
      
      await expect(
        marketplace.connect(seller).listProduct("", "Description", "image.jpg", hre.ethers.parseEther("1"))
      ).to.be.revertedWith("Title cannot be empty");
    });

    it("Should fail with empty description", async function () {
      const { marketplace, seller } = await loadFixture(deployMarketplaceFixture);
      
      await expect(
        marketplace.connect(seller).listProduct("Test", "", "image.jpg", hre.ethers.parseEther("1"))
      ).to.be.revertedWith("Description cannot be empty");
    });
  });

  describe("Product Purchase", function () {
    async function listProductFixture() {
      const { marketplace, owner, seller, buyer, buyer2 } = await loadFixture(deployMarketplaceFixture);
      
      // List a product
      await marketplace.connect(seller).listProduct(
        "Test Product",
        "Test Description",
        "test.jpg",
        hre.ethers.parseEther("1") // 1 ETH
      );

      return { marketplace, owner, seller, buyer, buyer2 };
    }

    it("Should allow purchase of available product", async function () {
      const { marketplace, seller, buyer } = await loadFixture(listProductFixture);
      
      const price = hre.ethers.parseEther("1");
      const platformFee = (price * 250n) / 10000n; // 2.5% fee
      const sellerAmount = price - platformFee;

      const initialSellerBalance = await hre.ethers.provider.getBalance(seller.address);

      // Purchase product
      await marketplace.connect(buyer).purchaseProduct(0, {
        value: price
      });

      // Check product data updated
      const product = await marketplace.getProduct(0);
      expect(product.buyer).to.equal(buyer.address);
      expect(product.status).to.equal(1); // Sold
      expect(product.soldAt).to.be.greaterThan(0);

      // Check seller received payment (minus gas and platform fee)
      const finalSellerBalance = await hre.ethers.provider.getBalance(seller.address);
      expect(finalSellerBalance).to.be.greaterThan(initialSellerBalance);
    });

    it("Should fail if seller tries to buy their own product", async function () {
      const { marketplace, seller } = await loadFixture(listProductFixture);
      
      await expect(
        marketplace.connect(seller).purchaseProduct(0, {
          value: hre.ethers.parseEther("1")
        })
      ).to.be.revertedWith("Seller cannot buy their own product");
    });

    it("Should fail with incorrect payment amount", async function () {
      const { marketplace, buyer } = await loadFixture(listProductFixture);
      
      await expect(
        marketplace.connect(buyer).purchaseProduct(0, {
          value: hre.ethers.parseEther("0.5") // Wrong amount
        })
      ).to.be.revertedWith("Incorrect payment amount");
    });

    it("Should fail if product is already sold", async function () {
      const { marketplace, buyer, buyer2 } = await loadFixture(listProductFixture);
      
      // First buyer purchases
      await marketplace.connect(buyer).purchaseProduct(0, {
        value: hre.ethers.parseEther("1")
      });

      // Second buyer tries to purchase same product
      await expect(
        marketplace.connect(buyer2).purchaseProduct(0, {
          value: hre.ethers.parseEther("1")
        })
      ).to.be.revertedWith("Product is not available");
    });

    it("Should fail for non-existent product", async function () {
      const { marketplace, buyer } = await loadFixture(listProductFixture);
      
      await expect(
        marketplace.connect(buyer).purchaseProduct(999, {
          value: hre.ethers.parseEther("1")
        })
      ).to.be.revertedWith("Product does not exist");
    });
  });

  describe("Product Cancellation", function () {
    async function listProductFixture() {
      const { marketplace, owner, seller, buyer, buyer2 } = await loadFixture(deployMarketplaceFixture);
      
      // List a product
      await marketplace.connect(seller).listProduct(
        "Test Product",
        "Test Description",
        "test.jpg",
        hre.ethers.parseEther("1")
      );

      return { marketplace, owner, seller, buyer, buyer2 };
    }

    it("Should allow seller to cancel their product", async function () {
      const { marketplace, seller } = await loadFixture(listProductFixture);
      
      // Cancel product
      await marketplace.connect(seller).cancelProduct(0);

      // Check product status updated
      const product = await marketplace.getProduct(0);
      expect(product.status).to.equal(2); // Cancelled
    });

    it("Should fail if non-seller tries to cancel", async function () {
      const { marketplace, buyer } = await loadFixture(listProductFixture);
      
      await expect(
        marketplace.connect(buyer).cancelProduct(0)
      ).to.be.revertedWith("Only product seller can call this");
    });

    it("Should fail to cancel already sold product", async function () {
      const { marketplace, seller, buyer } = await loadFixture(listProductFixture);
      
      // First, buy the product
      await marketplace.connect(buyer).purchaseProduct(0, {
        value: hre.ethers.parseEther("1")
      });

      // Then try to cancel
      await expect(
        marketplace.connect(seller).cancelProduct(0)
      ).to.be.revertedWith("Product is not available");
    });
  });

  describe("View Functions", function () {
    it("Should return available products only", async function () {
      const { marketplace, seller, buyer } = await loadFixture(deployMarketplaceFixture);
      
      // List multiple products
      await marketplace.connect(seller).listProduct("Product 1", "Desc 1", "img1.jpg", hre.ethers.parseEther("1"));
      await marketplace.connect(seller).listProduct("Product 2", "Desc 2", "img2.jpg", hre.ethers.parseEther("2"));
      await marketplace.connect(seller).listProduct("Product 3", "Desc 3", "img3.jpg", hre.ethers.parseEther("3"));
      
      // Buy one product
      await marketplace.connect(buyer).purchaseProduct(1, {
        value: hre.ethers.parseEther("2")
      });
      
      // Cancel one product
      await marketplace.connect(seller).cancelProduct(2);
      
      const availableProducts = await marketplace.getAvailableProducts();
      expect(availableProducts.length).to.equal(1);
      expect(availableProducts[0].title).to.equal("Product 1");
    });

    it("Should return all products regardless of status", async function () {
      const { marketplace, seller } = await loadFixture(deployMarketplaceFixture);
      
      // List multiple products
      await marketplace.connect(seller).listProduct("Product 1", "Desc 1", "img1.jpg", hre.ethers.parseEther("1"));
      await marketplace.connect(seller).listProduct("Product 2", "Desc 2", "img2.jpg", hre.ethers.parseEther("2"));
      
      const allProducts = await marketplace.getAllProducts();
      expect(allProducts.length).to.equal(2);
      expect(allProducts[0].title).to.equal("Product 1");
      expect(allProducts[1].title).to.equal("Product 2");
    });

    it("Should return platform statistics", async function () {
      const { marketplace, seller, buyer } = await loadFixture(deployMarketplaceFixture);
      
      // List products
      await marketplace.connect(seller).listProduct("Product 1", "Desc 1", "img1.jpg", hre.ethers.parseEther("1"));
      await marketplace.connect(seller).listProduct("Product 2", "Desc 2", "img2.jpg", hre.ethers.parseEther("2"));
      await marketplace.connect(seller).listProduct("Product 3", "Desc 3", "img3.jpg", hre.ethers.parseEther("3"));
      
      // Buy one
      await marketplace.connect(buyer).purchaseProduct(0, {
        value: hre.ethers.parseEther("1")
      });
      
      // Cancel one
      await marketplace.connect(seller).cancelProduct(2);
      
      const stats = await marketplace.getPlatformStats();
      expect(stats.totalProducts).to.equal(3);
      expect(stats.availableProducts).to.equal(1);
      expect(stats.soldProducts).to.equal(1);
      expect(stats.cancelledProducts).to.equal(1);
    });
  });

  describe("Platform Management", function () {
    it("Should allow platform owner to update fee", async function () {
      const { marketplace, owner } = await loadFixture(deployMarketplaceFixture);
      
      // Update platform fee to 5%
      await marketplace.connect(owner).updatePlatformFee(500);
      
      expect(await marketplace.platformFeePercent()).to.equal(500);
    });

    it("Should fail if non-owner tries to update fee", async function () {
      const { marketplace, seller } = await loadFixture(deployMarketplaceFixture);
      
      await expect(
        marketplace.connect(seller).updatePlatformFee(500)
      ).to.be.revertedWith("Only platform owner can call this");
    });

    it("Should fail if fee is too high", async function () {
      const { marketplace, owner } = await loadFixture(deployMarketplaceFixture);
      
      await expect(
        marketplace.connect(owner).updatePlatformFee(1500) // 15%
      ).to.be.revertedWith("Platform fee cannot exceed 10%");
    });
  });
});
