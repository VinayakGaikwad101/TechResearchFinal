// SPDX-License-Identifier: MIT
// This specifies the license for the contract
pragma solidity ^0.8.19;
// This specifies the Solidity compiler version to use

// Main contract for handling product marketplace where only 1 person can buy each product
contract Marketplace {
    
    // Enum to track product status
    enum ProductStatus {
        Available,    // Product is available for purchase
        Sold,         // Product has been sold
        Cancelled     // Product listing has been cancelled
    }
    
    // Structure to store all product data
    struct Product {
        uint256 id;                    // Unique product ID
        address payable seller;        // Address of product seller (can receive payments)
        address buyer;                 // Address of buyer (zero address if not sold)
        string title;                  // Product title
        string description;            // Product description
        string imageUrl;               // URL for product image (from Cloudinary)
        uint256 price;                 // Product price in wei
        ProductStatus status;          // Current status of the product
        uint256 listedAt;             // Timestamp when product was listed
        uint256 soldAt;               // Timestamp when product was sold (0 if not sold)
    }
    
    // Mapping to store products by ID
    mapping(uint256 => Product) public products;
    
    // Mapping to track products listed by each seller
    // seller address => array of product IDs
    mapping(address => uint256[]) public sellerProducts;
    
    // Mapping to track products bought by each buyer
    // buyer address => array of product IDs
    mapping(address => uint256[]) public buyerProducts;
    
    // Counter to assign unique IDs to products
    uint256 public productCounter;
    
    // Platform fee percentage (in basis points, e.g., 250 = 2.5%)
    uint256 public platformFeePercent = 250; // 2.5% platform fee
    
    // Address to receive platform fees
    address payable public platformOwner;
    
    // Event emitted when a new product is listed
    event ProductListed(
        uint256 indexed productId,     // Product ID (indexed for filtering)
        address indexed seller,        // Seller address
        string title,                  // Product title
        uint256 price,                // Product price
        uint256 timestamp             // When product was listed
    );
    
    // Event emitted when a product is purchased
    event ProductPurchased(
        uint256 indexed productId,     // Product ID
        address indexed seller,        // Seller address
        address indexed buyer,         // Buyer address
        uint256 price,                // Purchase price
        uint256 timestamp             // When product was purchased
    );
    
    // Event emitted when a product listing is cancelled
    event ProductCancelled(
        uint256 indexed productId,     // Product ID
        address indexed seller,        // Seller address
        uint256 timestamp             // When product was cancelled
    );
    
    // Event emitted when platform fee is updated
    event PlatformFeeUpdated(
        uint256 oldFee,               // Previous fee percentage
        uint256 newFee                // New fee percentage
    );
    
    // Modifier to ensure only product seller can call certain functions
    modifier onlySeller(uint256 _productId) {
        require(products[_productId].seller == msg.sender, "Only product seller can call this");
        _; // Continue with function execution
    }
    
    // Modifier to check if product exists
    modifier productExists(uint256 _productId) {
        require(_productId < productCounter, "Product does not exist");
        _; // Continue with function execution
    }
    
    // Modifier to check if product is available for purchase
    modifier productAvailable(uint256 _productId) {
        require(products[_productId].status == ProductStatus.Available, "Product is not available");
        _; // Continue with function execution
    }
    
    // Modifier to ensure only platform owner can call certain functions
    modifier onlyPlatformOwner() {
        require(msg.sender == platformOwner, "Only platform owner can call this");
        _; // Continue with function execution
    }
    
    // Constructor to set platform owner
    constructor() {
        platformOwner = payable(msg.sender); // Set contract deployer as platform owner
    }
    
    // Function to list a new product for sale
    function listProduct(
        string memory _title,           // Product title
        string memory _description,     // Product description
        string memory _imageUrl,        // Image URL from Cloudinary
        uint256 _price                 // Product price in wei
    ) external returns (uint256) {     // Returns the new product ID
        
        // Validate input parameters
        require(_price > 0, "Price must be greater than 0");
        require(bytes(_title).length > 0, "Title cannot be empty");
        require(bytes(_description).length > 0, "Description cannot be empty");
        
        // Create new product and store in mapping
        products[productCounter] = Product({
            id: productCounter,
            seller: payable(msg.sender),   // Set caller as seller
            buyer: address(0),             // No buyer initially (zero address)
            title: _title,
            description: _description,
            imageUrl: _imageUrl,
            price: _price,
            status: ProductStatus.Available, // Product starts as available
            listedAt: block.timestamp,     // Current timestamp
            soldAt: 0                      // Not sold yet
        });
        
        // Add product ID to seller's product list
        sellerProducts[msg.sender].push(productCounter);
        
        // Emit event for frontend to listen to
        emit ProductListed(productCounter, msg.sender, _title, _price, block.timestamp);
        
        // Increment counter for next product
        productCounter++;
        
        // Return the ID of the newly listed product
        return productCounter - 1;
    }
    
    // Function for users to purchase a product
    function purchaseProduct(uint256 _productId) 
        external                        // Can be called by anyone
        payable                         // Function can receive Ether
        productExists(_productId)       // Check product exists
        productAvailable(_productId)    // Check product is available
    {
        // Get reference to product data
        Product storage product = products[_productId];
        
        // Ensure buyer is not the seller
        require(msg.sender != product.seller, "Seller cannot buy their own product");
        
        // Ensure correct payment amount
        require(msg.value == product.price, "Incorrect payment amount");
        
        // Calculate platform fee
        uint256 platformFee = (msg.value * platformFeePercent) / 10000;
        
        // Calculate seller amount (total - platform fee)
        uint256 sellerAmount = msg.value - platformFee;
        
        // Update product data
        product.buyer = msg.sender;              // Set buyer
        product.status = ProductStatus.Sold;     // Mark as sold
        product.soldAt = block.timestamp;        // Record sale timestamp
        
        // Add product to buyer's purchase list
        buyerProducts[msg.sender].push(_productId);
        
        // Transfer payment to seller
        product.seller.transfer(sellerAmount);
        
        // Transfer platform fee to platform owner
        if (platformFee > 0) {
            platformOwner.transfer(platformFee);
        }
        
        // Emit purchase event
        emit ProductPurchased(_productId, product.seller, msg.sender, msg.value, block.timestamp);
    }
    
    // Function for seller to cancel a product listing
    function cancelProduct(uint256 _productId) 
        external                        // Can be called externally
        productExists(_productId)       // Check product exists
        onlySeller(_productId)          // Only seller can cancel
        productAvailable(_productId)    // Can only cancel available products
    {
        // Update product status
        products[_productId].status = ProductStatus.Cancelled;
        
        // Emit cancellation event
        emit ProductCancelled(_productId, msg.sender, block.timestamp);
    }
    
    // Function to get product details
    function getProduct(uint256 _productId) 
        external                        // Can be called externally
        view                           // Read-only function (doesn't modify state)
        productExists(_productId)       // Check product exists
        returns (Product memory)        // Returns product data
    {
        return products[_productId];
    }
    
    // Function to get all available products
    function getAvailableProducts() external view returns (Product[] memory) {
        // First, count available products
        uint256 availableCount = 0;
        for (uint256 i = 0; i < productCounter; i++) {
            if (products[i].status == ProductStatus.Available) {
                availableCount++;
            }
        }
        
        // Create array to hold available products
        Product[] memory availableProducts = new Product[](availableCount);
        
        // Fill array with available products
        uint256 currentIndex = 0;
        for (uint256 i = 0; i < productCounter; i++) {
            if (products[i].status == ProductStatus.Available) {
                availableProducts[currentIndex] = products[i];
                currentIndex++;
            }
        }
        
        return availableProducts;
    }
    
    // Function to get all products (regardless of status)
    function getAllProducts() external view returns (Product[] memory) {
        // Create array to hold all products
        Product[] memory allProducts = new Product[](productCounter);
        
        // Loop through all products and add to array
        for (uint256 i = 0; i < productCounter; i++) {
            allProducts[i] = products[i];
        }
        
        return allProducts;
    }
    
    // Function to get products listed by a specific seller
    function getSellerProducts(address _seller) 
        external 
        view 
        returns (uint256[] memory) 
    {
        return sellerProducts[_seller];
    }
    
    // Function to get products bought by a specific buyer
    function getBuyerProducts(address _buyer) 
        external 
        view 
        returns (uint256[] memory) 
    {
        return buyerProducts[_buyer];
    }
    
    // Function to update platform fee (only platform owner)
    function updatePlatformFee(uint256 _newFeePercent) 
        external 
        onlyPlatformOwner 
    {
        // Ensure fee is reasonable (max 10%)
        require(_newFeePercent <= 1000, "Platform fee cannot exceed 10%");
        
        uint256 oldFee = platformFeePercent;
        platformFeePercent = _newFeePercent;
        
        emit PlatformFeeUpdated(oldFee, _newFeePercent);
    }
    
    // Function to transfer platform ownership
    function transferPlatformOwnership(address payable _newOwner) 
        external 
        onlyPlatformOwner 
    {
        require(_newOwner != address(0), "New owner cannot be zero address");
        platformOwner = _newOwner;
    }
    
    // Function to get platform statistics
    function getPlatformStats() 
        external 
        view 
        returns (
            uint256 totalProducts,      // Total products ever listed
            uint256 availableProducts,  // Currently available products
            uint256 soldProducts,       // Total sold products
            uint256 cancelledProducts   // Total cancelled products
        ) 
    {
        uint256 available = 0;
        uint256 sold = 0;
        uint256 cancelled = 0;
        
        // Count products by status
        for (uint256 i = 0; i < productCounter; i++) {
            if (products[i].status == ProductStatus.Available) {
                available++;
            } else if (products[i].status == ProductStatus.Sold) {
                sold++;
            } else if (products[i].status == ProductStatus.Cancelled) {
                cancelled++;
            }
        }
        
        return (productCounter, available, sold, cancelled);
    }
}
