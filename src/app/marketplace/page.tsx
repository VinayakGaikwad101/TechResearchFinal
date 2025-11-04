"use client";

import React, { useEffect, useState, useCallback } from 'react';
import Link from 'next/link';
import Image from 'next/image';
import { useWeb3 } from '@/contexts/Web3Context';
import { Product } from '@/contracts/config';
import { ethers } from 'ethers';
import Navbar from '@/components/Navbar';

export default function MarketplacePage() {
  const { marketplaceContract, isConnected, account } = useWeb3();
  const [products, setProducts] = useState<Product[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [filter, setFilter] = useState<'all' | 'available' | 'sold' | 'cancelled' | 'purchased'>('available');
  const [currentPage, setCurrentPage] = useState(1);
  const [itemsPerPage] = useState(9); // 3x3 grid on desktop

  const loadProducts = useCallback(async () => {
    try {
      setLoading(true);
      setError(null);
      
      if (!marketplaceContract) {
        throw new Error('Marketplace contract not available');
      }

      const productData = await marketplaceContract.getAllProducts();
      
      const formattedProducts = productData.map((product: {
        id: bigint;
        seller: string;
        buyer: string;
        title: string;
        description: string;
        imageUrl: string;
        price: bigint;
        status: number;
        listedAt: bigint;
        soldAt: bigint;
      }, index: number) => ({
        id: product.id || BigInt(index),
        seller: product.seller || '',
        buyer: product.buyer || '',
        title: product.title || 'Untitled Product',
        description: product.description || 'No description available',
        imageUrl: product.imageUrl || '',
        price: product.price || BigInt(0),
        status: product.status !== undefined ? product.status : 0,
        listedAt: product.listedAt || BigInt(0),
        soldAt: product.soldAt || BigInt(0),
      }));
      setProducts(formattedProducts);
    } catch (productError) {
      console.error('Error loading products:', productError);
      setError('Failed to load products. Please make sure the Hardhat network is running and contracts are deployed.');
    } finally {
      setLoading(false);
    }
  }, [marketplaceContract]);

  useEffect(() => {
    if (isConnected && marketplaceContract) {
      loadProducts();
    }
  }, [isConnected, marketplaceContract, filter, loadProducts]);

  useEffect(() => {
    setCurrentPage(1); // Reset to first page when filter changes
  }, [filter]);

  const filteredProducts = products.filter((product) => {
    if (!product) return false;
    
    const isPurchasedByUser = account?.toLowerCase() === product.buyer?.toLowerCase();

    switch (filter) {
      case 'all':
        return true;
      case 'available':
        return Number(product.status) === 0;
      case 'sold':
        return Number(product.status) === 1;
      case 'cancelled':
        return Number(product.status) === 2;
      case 'purchased':
        return isPurchasedByUser && Number(product.status) === 1;
      default:
        return true;
    }
  });

  // Pagination calculations
  const totalPages = Math.ceil(filteredProducts.length / itemsPerPage);
  const startIndex = (currentPage - 1) * itemsPerPage;
  const endIndex = startIndex + itemsPerPage;
  const currentProducts = filteredProducts.slice(startIndex, endIndex);

  const goToPage = (page: number) => {
    setCurrentPage(page);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const goToPrevious = () => {
    if (currentPage > 1) {
      goToPage(currentPage - 1);
    }
  };

  const goToNext = () => {
    if (currentPage < totalPages) {
      goToPage(currentPage + 1);
    }
  };

  const getVisiblePages = () => {
    const delta = 2;
    const range = [];
    const rangeWithDots = [];

    for (let i = Math.max(2, currentPage - delta); i <= Math.min(totalPages - 1, currentPage + delta); i++) {
      range.push(i);
    }

    if (currentPage - delta > 2) {
      rangeWithDots.push(1, '...');
    } else {
      rangeWithDots.push(1);
    }

    rangeWithDots.push(...range);

    if (currentPage + delta < totalPages - 1) {
      rangeWithDots.push('...', totalPages);
    } else {
      rangeWithDots.push(totalPages);
    }

    return rangeWithDots;
  };

  const formatEther = (value: bigint) => {
    try {
      return parseFloat(ethers.formatEther(value || BigInt(0))).toFixed(4);
    } catch {
      return '0.0000';
    }
  };

  const getStatusText = (status: number | bigint) => {
    const statusNum = Number(status);
    switch (statusNum) {
      case 0:
        return 'Available';
      case 1:
        return 'Sold';
      case 2:
        return 'Cancelled';
      default:
        return 'Unknown';
    }
  };

  const getStatusColor = (status: number | bigint) => {
    const statusNum = Number(status);
    switch (statusNum) {
      case 0:
        return 'bg-green-100 text-green-800';
      case 1:
        return 'bg-blue-100 text-blue-800';
      case 2:
        return 'bg-red-100 text-red-800';
      default:
        return 'bg-gray-100 text-gray-800';
    }
  };

  const formatDate = (timestamp: bigint) => {
    try {
      return new Date(Number(timestamp || BigInt(0)) * 1000).toLocaleDateString();
    } catch {
      return 'Unknown';
    }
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
              Please connect your wallet to view the marketplace
            </p>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-gray-50">
      <Navbar />
      
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-4 sm:py-8">
        <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center mb-6 sm:mb-8 gap-4">
          <h1 className="text-2xl sm:text-3xl font-bold text-gray-900">Marketplace</h1>
          
          <div className="flex flex-col sm:flex-row gap-4 w-full sm:w-auto">
            {/* Filter Buttons */}
            <div className="flex flex-wrap bg-gray-200 rounded-lg p-1 gap-1">
              <button
                onClick={() => setFilter('all')}
                className={`px-2 sm:px-3 py-2 rounded-md text-xs sm:text-sm font-medium transition-colors ${
                  filter === 'all'
                    ? 'bg-white text-blue-600 shadow-sm'
                    : 'text-gray-600 hover:text-gray-900'
                }`}
              >
                All
              </button>
              <button
                onClick={() => setFilter('available')}
                className={`px-2 sm:px-3 py-2 rounded-md text-xs sm:text-sm font-medium transition-colors ${
                  filter === 'available'
                    ? 'bg-white text-blue-600 shadow-sm'
                    : 'text-gray-600 hover:text-gray-900'
                }`}
              >
                Available
              </button>
              <button
                onClick={() => setFilter('sold')}
                className={`px-2 sm:px-3 py-2 rounded-md text-xs sm:text-sm font-medium transition-colors ${
                  filter === 'sold'
                    ? 'bg-white text-blue-600 shadow-sm'
                    : 'text-gray-600 hover:text-gray-900'
                }`}
              >
                Sold
              </button>
              <button
                onClick={() => setFilter('cancelled')}
                className={`px-2 sm:px-3 py-2 rounded-md text-xs sm:text-sm font-medium transition-colors ${
                  filter === 'cancelled'
                    ? 'bg-white text-blue-600 shadow-sm'
                    : 'text-gray-600 hover:text-gray-900'
                }`}
              >
                Cancelled
              </button>
              <button
                onClick={() => setFilter('purchased')}
                className={`px-2 sm:px-3 py-2 rounded-md text-xs sm:text-sm font-medium transition-colors ${
                  filter === 'purchased'
                    ? 'bg-white text-blue-600 shadow-sm'
                    : 'text-gray-600 hover:text-gray-900'
                }`}
              >
                My Purchases
              </button>
            </div>
            
            <Link
              href="/list-product"
              className="bg-blue-600 text-white px-4 sm:px-6 py-2 sm:py-3 rounded-lg font-semibold hover:bg-blue-700 transition-colors text-center text-sm sm:text-base"
            >
              List Product
            </Link>
          </div>
        </div>

        {loading ? (
          <div className="text-center py-12">
            <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-blue-600 mx-auto"></div>
            <p className="mt-4 text-gray-600">Loading products...</p>
          </div>
        ) : error ? (
          <div className="text-center py-12 bg-white rounded-lg shadow">
            <div className="text-red-600 mb-4">
              <svg className="mx-auto h-12 w-12" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 9v2m0 4h.01m-6.938 4h13.856c1.54 0 2.502-1.667 1.732-2.5L13.732 4c-.77-.833-1.964-.833-2.732 0L3.732 16.5c-.77.833.192 2.5 1.732 2.5z" />
              </svg>
            </div>
            <h2 className="text-xl font-semibold text-gray-900 mb-2">Connection Error</h2>
            <p className="text-gray-500 mb-6">{error}</p>
            <div className="space-y-2">
              <p className="text-sm text-gray-600">To fix this issue:</p>
              <ol className="text-sm text-gray-600 text-left max-w-md mx-auto space-y-1">
                <li>1. Make sure Hardhat network is running: <code className="bg-gray-100 px-1 rounded">npx hardhat node</code></li>
                <li>2. Deploy contracts: <code className="bg-gray-100 px-1 rounded">npx hardhat ignition deploy ./ignition/modules/Deploy.ts --network localhost</code></li>
                <li>3. Connect MetaMask to localhost:8545</li>
              </ol>
            </div>
            <button
              onClick={loadProducts}
              className="mt-6 bg-blue-600 text-white px-6 py-3 rounded-lg font-semibold hover:bg-blue-700 transition-colors"
            >
              Retry
            </button>
          </div>
        ) : filteredProducts.length === 0 ? (
          <div className="text-center py-12 bg-white rounded-lg shadow">
            <h2 className="text-xl font-semibold text-gray-900 mb-2">
              {products.length === 0 
                ? 'No Products Yet' 
                : `No ${filter === 'all' ? '' : filter} products found`
              }
            </h2>
            <p className="text-gray-500 mb-6">
              {products.length === 0 
                ? 'Be the first to list a product!' 
                : filter === 'purchased'
                ? "You haven't purchased any products yet."
                : filter === 'available'
                ? 'All products are currently sold or cancelled.'
                : `Try selecting a different filter or list a new product.`
              }
            </p>
            <Link
              href="/list-product"
              className="bg-blue-600 text-white px-6 py-3 rounded-lg font-semibold hover:bg-blue-700 transition-colors"
            >
              {products.length === 0 ? 'List First Product' : 'List Product'}
            </Link>
          </div>
        ) : (
          <>
            {/* Results Info */}
            <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center mb-6 gap-4">
              <p className="text-sm text-gray-600">
                Showing {startIndex + 1}-{Math.min(endIndex, filteredProducts.length)} of {filteredProducts.length} products
              </p>
              <div className="text-sm text-gray-500">
                Page {currentPage} of {totalPages}
              </div>
            </div>

            {/* Responsive Grid */}
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4 sm:gap-6">
              {currentProducts.map((product, index) => (
                <div key={product?.id?.toString() || index} className="bg-white rounded-lg shadow-md overflow-hidden hover:shadow-lg transition-shadow">
                  {product?.imageUrl && (
                    <Image
                      src={product.imageUrl}
                      alt={product.title || 'Product'}
                      width={400}
                      height={200}
                      className="w-full h-48 object-cover"
                    />
                  )}
                  <div className="p-4 sm:p-6">
                    <div className="flex justify-between items-start mb-2">
                      <h3 className="text-lg sm:text-xl font-semibold text-gray-900 line-clamp-1 flex-1 mr-2">{product?.title || 'Untitled'}</h3>
                      <span className={`px-2 py-1 text-xs rounded-full whitespace-nowrap ${getStatusColor(product?.status)}`}>
                        {getStatusText(product?.status)}
                      </span>
                    </div>
                    
                    <p className="text-gray-600 mb-4 line-clamp-2 text-sm sm:text-base">{product?.description || 'No description'}</p>
                    
                    <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center mb-4 gap-2">
                      <span className="text-xl sm:text-2xl font-bold text-blue-600">
                        {formatEther(product?.price)} ETH
                      </span>
                      <span className="text-xs sm:text-sm text-gray-500">
                        Listed {formatDate(product?.listedAt)}
                      </span>
                    </div>
                    
                    {Number(product?.status) === 1 && product?.soldAt && Number(product.soldAt) > 0 && (
                      <p className="text-xs sm:text-sm text-gray-500 mb-4">
                        Sold on {formatDate(product.soldAt)}
                      </p>
                    )}
                    
                    <Link
                      href={`/marketplace/${product?.id?.toString() || '0'}`}
                      className="block w-full text-center bg-blue-600 text-white py-2 sm:py-3 rounded-md hover:bg-blue-700 transition-colors text-sm sm:text-base font-medium"
                    >
                      View Details
                    </Link>
                  </div>
                </div>
              ))}
            </div>

            {/* Pagination */}
            {totalPages > 1 && (
              <div className="flex flex-col sm:flex-row justify-center items-center mt-8 gap-4">
                <div className="flex items-center space-x-1">
                  {/* Previous Button */}
                  <button
                    onClick={goToPrevious}
                    disabled={currentPage === 1}
                    className={`px-3 py-2 rounded-md text-sm font-medium transition-colors ${
                      currentPage === 1
                        ? 'bg-gray-100 text-gray-400 cursor-not-allowed'
                        : 'bg-white text-gray-700 hover:bg-gray-50 border border-gray-300'
                    }`}
                  >
                    Previous
                  </button>

                  {/* Page Numbers */}
                  <div className="hidden sm:flex items-center space-x-1">
                    {getVisiblePages().map((page, index) => (
                      <button
                        key={index}
                        onClick={() => typeof page === 'number' && goToPage(page)}
                        disabled={typeof page !== 'number'}
                        className={`px-3 py-2 rounded-md text-sm font-medium transition-colors ${
                          page === currentPage
                            ? 'bg-blue-600 text-white'
                            : typeof page === 'number'
                            ? 'bg-white text-gray-700 hover:bg-gray-50 border border-gray-300'
                            : 'bg-transparent text-gray-400 cursor-default'
                        }`}
                      >
                        {page}
                      </button>
                    ))}
                  </div>

                  {/* Mobile Page Info */}
                  <div className="sm:hidden px-3 py-2 text-sm text-gray-600">
                    {currentPage} / {totalPages}
                  </div>

                  {/* Next Button */}
                  <button
                    onClick={goToNext}
                    disabled={currentPage === totalPages}
                    className={`px-3 py-2 rounded-md text-sm font-medium transition-colors ${
                      currentPage === totalPages
                        ? 'bg-gray-100 text-gray-400 cursor-not-allowed'
                        : 'bg-white text-gray-700 hover:bg-gray-50 border border-gray-300'
                    }`}
                  >
                    Next
                  </button>
                </div>
              </div>
            )}
          </>
        )}
      </div>
    </div>
  );
}
