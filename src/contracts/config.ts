// Contract addresses from deployment, place them below
export const CONTRACT_ADDRESSES = {
  CAMPAIGN: "0x5FbDB2315678afecb367f032d93F642f64180aa3",
  MARKETPLACE: "0xe7f1725E7734CE288F8367e1Bb143E90bb3F0512",
} as const;

// Network configuration
export const NETWORK_CONFIG = {
  chainId: 31337, // Hardhat local network
  name: "Hardhat Local",
  rpcUrl: "http://127.0.0.1:8545",
} as const;

// Campaign Contract ABI (simplified for key functions)
export const CAMPAIGN_ABI = [
  "function createCampaign(string memory _title, string memory _description, string memory _imageUrl, uint256 _goalAmount, uint256 _durationInDays) external",
  "function contribute(uint256 _campaignId) external payable",
  "function withdrawFunds(uint256 _campaignId) external",
  "function cancelCampaign(uint256 _campaignId) external",
  "function getCampaign(uint256 _campaignId) external view returns (tuple(address owner, string title, string description, string imageUrl, uint256 goalAmount, uint256 raisedAmount, uint256 deadline, bool isActive, bool goalReached))",
  "function getAllCampaigns() external view returns (tuple(address owner, string title, string description, string imageUrl, uint256 goalAmount, uint256 raisedAmount, uint256 deadline, bool isActive, bool goalReached)[])",
  "function getContributors(uint256 _campaignId) external view returns (address[])",
  "function getContribution(uint256 _campaignId, address _contributor) external view returns (uint256)",
  "function campaignCounter() external view returns (uint256)",
  "event CampaignCreated(uint256 indexed campaignId, address indexed owner, string title, uint256 goalAmount, uint256 deadline)",
  "event ContributionMade(uint256 indexed campaignId, address indexed contributor, uint256 amount)",
  "event FundsWithdrawn(uint256 indexed campaignId, address indexed owner, uint256 amount)",
  "event CampaignCancelled(uint256 indexed campaignId, address indexed owner)",
] as const;

// Marketplace Contract ABI (simplified for key functions)
export const MARKETPLACE_ABI = [
  "function listProduct(string memory _title, string memory _description, string memory _imageUrl, uint256 _price) external",
  "function purchaseProduct(uint256 _productId) external payable",
  "function cancelProduct(uint256 _productId) external",
  "function getProduct(uint256 _productId) external view returns (tuple(uint256 id, address seller, address buyer, string title, string description, string imageUrl, uint256 price, uint8 status, uint256 listedAt, uint256 soldAt))",
  "function getAllProducts() external view returns (tuple(uint256 id, address seller, address buyer, string title, string description, string imageUrl, uint256 price, uint8 status, uint256 listedAt, uint256 soldAt)[])",
  "function getAvailableProducts() external view returns (tuple(uint256 id, address seller, address buyer, string title, string description, string imageUrl, uint256 price, uint8 status, uint256 listedAt, uint256 soldAt)[])",
  "function getPlatformStats() external view returns (tuple(uint256 totalProducts, uint256 availableProducts, uint256 soldProducts, uint256 cancelledProducts))",
  "function updatePlatformFee(uint256 _newFeePercent) external",
  "function productCounter() external view returns (uint256)",
  "function platformOwner() external view returns (address)",
  "function platformFeePercent() external view returns (uint256)",
  "event ProductListed(uint256 indexed productId, address indexed seller, string title, uint256 price)",
  "event ProductSold(uint256 indexed productId, address indexed seller, address indexed buyer, uint256 price)",
  "event ProductCancelled(uint256 indexed productId, address indexed seller)",
] as const;

// Product status enum
export enum ProductStatus {
  Available = 0,
  Sold = 1,
  Cancelled = 2,
}

// Type definitions
export interface Campaign {
  id: bigint;
  owner: string;
  contributors: string[];
  title: string;
  description: string;
  imageUrl: string;
  goalAmount: bigint;
  raisedAmount: bigint;
  deadline: bigint;
  isActive: boolean;
  goalReached: boolean;
}

export interface Product {
  id: bigint;
  seller: string;
  buyer: string;
  title: string;
  description: string;
  imageUrl: string;
  price: bigint;
  status: ProductStatus;
  listedAt: bigint;
  soldAt: bigint;
}

export interface PlatformStats {
  totalProducts: bigint;
  availableProducts: bigint;
  soldProducts: bigint;
  cancelledProducts: bigint;
}
