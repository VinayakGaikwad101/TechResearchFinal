"use client";

import React, { useEffect, useState } from "react";
import { useParams, useRouter } from "next/navigation";
import { useWeb3 } from "@/contexts/Web3Context";
import { Product } from "@/contracts/config";
import { ethers } from "ethers";
import Navbar from "@/components/Navbar";

export default function ProductDetailPage() {
  const params = useParams();
  const router = useRouter();
  const { marketplaceContract, isConnected, account } = useWeb3();
  const [product, setProduct] = useState<Product | null>(null);
  const [loading, setLoading] = useState(true);
  const [purchasing, setPurchasing] = useState(false);
  const [cancelling, setCancelling] = useState(false);

  useEffect(() => {
    if (isConnected && marketplaceContract && params.id) {
      loadProduct();
    }
  }, [isConnected, marketplaceContract, params.id]);

  const loadProduct = async () => {
    try {
      setLoading(true);
      const productData = await marketplaceContract!.getProduct(params.id);

      const formattedProduct: Product = {
        id: productData.id,
        seller: productData.seller,
        buyer: productData.buyer,
        title: productData.title,
        description: productData.description,
        imageUrl: productData.imageUrl,
        price: productData.price,
        status: productData.status,
        listedAt: productData.listedAt,
        soldAt: productData.soldAt,
      };

      setProduct(formattedProduct);
    } catch (error) {
      console.error("Error loading product:", error);
    } finally {
      setLoading(false);
    }
  };

  const handlePurchase = async () => {
    if (!product || !marketplaceContract) return;

    try {
      setPurchasing(true);

      const tx = await marketplaceContract.purchaseProduct(product.id, {
        value: product.price,
      });

      console.log("Purchase transaction sent:", tx.hash);
      await tx.wait();
      console.log("Purchase confirmed");

      alert("Product purchased successfully!");
      await loadProduct(); // Reload to show updated status
    } catch (error: any) {
      console.error("Error purchasing product:", error);

      let errorMessage = "Failed to purchase product. Please try again.";

      if (error.reason) {
        errorMessage = error.reason;
      } else if (error.message) {
        if (error.message.includes("user rejected")) {
          errorMessage = "Transaction was rejected by user";
        } else if (error.message.includes("insufficient funds")) {
          errorMessage = "Insufficient funds for transaction";
        }
      }

      alert(errorMessage);
    } finally {
      setPurchasing(false);
    }
  };

  const handleCancel = async () => {
    if (!product || !marketplaceContract) return;

    try {
      setCancelling(true);

      const tx = await marketplaceContract.cancelProduct(product.id);

      console.log("Cancel transaction sent:", tx.hash);
      await tx.wait();
      console.log("Cancel confirmed");

      alert("Product listing cancelled successfully!");
      router.push("/marketplace");
    } catch (error: any) {
      console.error("Error cancelling product:", error);

      let errorMessage = "Failed to cancel listing. Please try again.";

      if (error.reason) {
        errorMessage = error.reason;
      } else if (error.message) {
        if (error.message.includes("user rejected")) {
          errorMessage = "Transaction was rejected by user";
        }
      }

      alert(errorMessage);
    } finally {
      setCancelling(false);
    }
  };

  const formatEther = (value: bigint) => {
    return parseFloat(ethers.formatEther(value)).toFixed(4);
  };

  const getStatusText = (status: number | bigint) => {
    const statusNum = Number(status);
    switch (statusNum) {
      case 0:
        return "Available";
      case 1:
        return "Sold";
      case 2:
        return "Cancelled";
      default:
        return "Unknown";
    }
  };

  const getStatusColor = (status: number | bigint) => {
    const statusNum = Number(status);
    switch (statusNum) {
      case 0:
        return "bg-green-100 text-green-800";
      case 1:
        return "bg-blue-100 text-blue-800";
      case 2:
        return "bg-red-100 text-red-800";
      default:
        return "bg-gray-100 text-gray-800";
    }
  };

  const formatDate = (timestamp: bigint) => {
    return new Date(Number(timestamp) * 1000).toLocaleDateString();
  };

  const formatAddress = (address: string) => {
    return `${address.slice(0, 6)}...${address.slice(-4)}`;
  };

  if (!isConnected) {
    return (
      <div className="min-h-screen bg-gray-50">
        <Navbar />
        <div className="flex items-center justify-center min-h-[calc(100vh-4rem)]">
          <div className="text-center">
            <h1 className="text-2xl font-bold text-gray-900 mb-4">
              Connect Your Wallet
            </h1>
            <p className="text-gray-600">
              Please connect your wallet to view product details
            </p>
          </div>
        </div>
      </div>
    );
  }

  if (loading) {
    return (
      <div className="min-h-screen bg-gray-50">
        <Navbar />
        <div className="flex items-center justify-center min-h-[calc(100vh-4rem)]">
          <div className="text-center">
            <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-blue-600 mx-auto mb-4"></div>
            <p className="text-gray-600">Loading product details...</p>
          </div>
        </div>
      </div>
    );
  }

  if (!product) {
    return (
      <div className="min-h-screen bg-gray-50">
        <Navbar />
        <div className="flex items-center justify-center min-h-[calc(100vh-4rem)]">
          <div className="text-center">
            <h1 className="text-2xl font-bold text-gray-900 mb-4">
              Product Not Found
            </h1>
            <p className="text-gray-600 mb-6">
              The product you're looking for doesn't exist or has been removed.
            </p>
            <button
              onClick={() => router.push("/marketplace")}
              className="bg-blue-600 text-white px-6 py-3 rounded-lg font-semibold hover:bg-blue-700 transition-colors"
            >
              Back to Marketplace
            </button>
          </div>
        </div>
      </div>
    );
  }

  const isOwner = account?.toLowerCase() === product.seller.toLowerCase();
  const canPurchase = Number(product.status) === 0 && !isOwner;
  const canCancel = Number(product.status) === 0 && isOwner;

  return (
    <div className="min-h-screen bg-gray-50">
      <Navbar />

      <div className="max-w-4xl mx-auto px-4 sm:px-6 lg:px-8 py-8">
        {/* Back Button */}
        <button
          onClick={() => router.back()}
          className="mb-6 flex items-center text-gray-600 hover:text-gray-900 transition-colors"
        >
          <svg
            className="w-5 h-5 mr-2"
            fill="none"
            stroke="currentColor"
            viewBox="0 0 24 24"
          >
            <path
              strokeLinecap="round"
              strokeLinejoin="round"
              strokeWidth={2}
              d="M15 19l-7-7 7-7"
            />
          </svg>
          Back to Marketplace
        </button>

        <div className="bg-white rounded-lg shadow-md overflow-hidden">
          <div className="md:flex">
            {/* Image Section */}
            <div className="md:w-1/2">
              {product.imageUrl ? (
                <img
                  src={product.imageUrl}
                  alt={product.title}
                  className="w-full h-96 object-cover"
                />
              ) : (
                <div className="w-full h-96 bg-gray-200 flex items-center justify-center">
                  <svg
                    className="w-24 h-24 text-gray-400"
                    fill="none"
                    stroke="currentColor"
                    viewBox="0 0 24 24"
                  >
                    <path
                      strokeLinecap="round"
                      strokeLinejoin="round"
                      strokeWidth={2}
                      d="M4 16l4.586-4.586a2 2 0 012.828 0L16 16m-2-2l1.586-1.586a2 2 0 012.828 0L20 14m-6-6h.01M6 20h12a2 2 0 002-2V6a2 2 0 00-2-2H6a2 2 0 00-2 2v12a2 2 0 002 2z"
                    />
                  </svg>
                </div>
              )}
            </div>

            {/* Details Section */}
            <div className="md:w-1/2 p-8">
              <div className="flex justify-between items-start mb-4">
                <h1 className="text-3xl font-bold text-gray-900">
                  {product.title}
                </h1>
                <span
                  className={`px-3 py-1 text-sm rounded-full ${getStatusColor(
                    product.status
                  )}`}
                >
                  {getStatusText(product.status)}
                </span>
              </div>

              <p className="text-gray-600 mb-6 text-lg leading-relaxed">
                {product.description}
              </p>

              <div className="space-y-4 mb-8">
                <div className="flex justify-between items-center">
                  <span className="text-gray-500">Price:</span>
                  <span className="text-3xl font-bold text-blue-600">
                    {formatEther(product.price)} ETH
                  </span>
                </div>

                <div className="flex justify-between items-center">
                  <span className="text-gray-500">Seller:</span>
                  <span className="font-mono text-sm text-gray-900">
                    {formatAddress(product.seller)}
                    {isOwner && (
                      <span className="ml-2 text-blue-600">(You)</span>
                    )}
                  </span>
                </div>

                {Number(product.status) === 1 && (
                  <div className="flex justify-between items-center">
                    <span className="text-gray-500">Buyer:</span>
                    <span className="font-mono text-sm text-gray-900">
                      {formatAddress(product.buyer)}
                    </span>
                  </div>
                )}

                <div className="flex justify-between items-center">
                  <span className="text-gray-500">Listed:</span>
                  <span className="text-gray-900">
                    {formatDate(product.listedAt)}
                  </span>
                </div>

                {Number(product.status) === 1 && product.soldAt > 0 && (
                  <div className="flex justify-between items-center">
                    <span className="text-gray-500">Sold:</span>
                    <span className="text-gray-900">
                      {formatDate(product.soldAt)}
                    </span>
                  </div>
                )}
              </div>

              {/* Action Buttons */}
              <div className="space-y-3">
                {canPurchase && (
                  <button
                    onClick={handlePurchase}
                    disabled={purchasing}
                    className="w-full bg-blue-600 text-white py-3 px-6 rounded-lg font-semibold hover:bg-blue-700 disabled:bg-blue-400 transition-colors"
                  >
                    {purchasing
                      ? "Purchasing..."
                      : `Purchase for ${formatEther(product.price)} ETH`}
                  </button>
                )}

                {canCancel && (
                  <button
                    onClick={handleCancel}
                    disabled={cancelling}
                    className="w-full bg-red-600 text-white py-3 px-6 rounded-lg font-semibold hover:bg-red-700 disabled:bg-red-400 transition-colors"
                  >
                    {cancelling ? "Cancelling..." : "Cancel Listing"}
                  </button>
                )}

                {Number(product.status) === 1 && (
                  <div className="text-center py-4 bg-blue-50 rounded-lg">
                    <p className="text-blue-800 font-medium">
                      This product has been sold
                    </p>
                  </div>
                )}

                {Number(product.status) === 2 && (
                  <div className="text-center py-4 bg-red-50 rounded-lg">
                    <p className="text-red-800 font-medium">
                      This listing has been cancelled
                    </p>
                  </div>
                )}

                {isOwner && Number(product.status) === 0 && (
                  <div className="text-center py-2 bg-yellow-50 rounded-lg">
                    <p className="text-yellow-800 text-sm">
                      You own this listing
                    </p>
                  </div>
                )}
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
