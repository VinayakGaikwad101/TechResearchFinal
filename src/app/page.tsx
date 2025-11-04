"use client";

import React, { useEffect, useState, useCallback } from 'react';
import Link from 'next/link';
import Image from 'next/image';
import { useWeb3 } from '@/contexts/Web3Context';
import { Campaign, Product } from '@/contracts/config';
import { ethers } from 'ethers';
import Navbar from '@/components/Navbar';

export default function Home() {
  const { campaignContract, marketplaceContract, isConnected } = useWeb3();
  const [campaigns, setCampaigns] = useState<Campaign[]>([]);
  const [products, setProducts] = useState<Product[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const loadData = useCallback(async () => {
    try {
      setLoading(true);
      setError(null);
      
      // Load campaigns with error handling
      try {
        const campaignData = await campaignContract!.getAllCampaigns();
        const formattedCampaigns = await Promise.all(
          campaignData.slice(0, 3).map(async (campaign: {
            owner: string;
            title: string;
            description: string;
            imageUrl: string;
            goalAmount: bigint;
            raisedAmount: bigint;
            deadline: bigint;
            isActive: boolean;
            goalReached: boolean;
          }, index: number) => {
            // Get contributors separately with error handling
            let contributors: string[] = [];
            try {
              contributors = await campaignContract!.getContributors(index);
            } catch (contributorError) {
              console.log('No contributors for campaign', index);
              contributors = [];
            }
            
            return {
              id: BigInt(index),
              owner: campaign.owner || '',
              contributors: contributors,
              title: campaign.title || 'Untitled Campaign',
              description: campaign.description || 'No description available',
              imageUrl: campaign.imageUrl || '',
              goalAmount: campaign.goalAmount || BigInt(0),
              raisedAmount: campaign.raisedAmount || BigInt(0),
              deadline: campaign.deadline || BigInt(0),
              isActive: campaign.isActive || false,
              goalReached: campaign.goalReached || false,
            };
          })
        );
        setCampaigns(formattedCampaigns);
      } catch (campaignError) {
        console.error('Error loading campaigns:', campaignError);
        setCampaigns([]);
      }

      // Load available products with error handling
      try {
        const productData = await marketplaceContract!.getAvailableProducts();
        const formattedProducts = productData.slice(0, 3).map((product: {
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
        }) => ({
          id: product.id || BigInt(0),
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
        setProducts([]);
      }
      
    } catch (generalError) {
      console.error('Error loading data:', generalError);
      setError('Failed to load data. Please make sure the Hardhat network is running and contracts are deployed.');
    } finally {
      setLoading(false);
    }
  }, [campaignContract, marketplaceContract]);

  useEffect(() => {
    if (isConnected && campaignContract && marketplaceContract) {
      loadData();
    }
  }, [isConnected, campaignContract, marketplaceContract, loadData]);

  const formatEther = (value: bigint) => {
    try {
      return parseFloat(ethers.formatEther(value || BigInt(0))).toFixed(4);
    } catch {
      return '0.0000';
    }
  };

  const calculateProgress = (raised: bigint, goal: bigint) => {
    if (!goal || goal === BigInt(0)) return 0;
    return Math.min((Number(raised || BigInt(0)) / Number(goal)) * 100, 100);
  };

  if (!isConnected) {
    return (
      <div className="min-h-screen bg-gray-50">
        <Navbar />
        <div className="flex items-center justify-center min-h-[calc(100vh-4rem)]">
          <div className="text-center">
            <h1 className="text-4xl font-bold text-gray-900 mb-4">
              Welcome to BlockMarket
            </h1>
            <p className="text-xl text-gray-600 mb-8">
              A decentralized marketplace for campaigns and products
            </p>
            <p className="text-gray-500">
              Please connect your wallet to get started
            </p>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-gray-50">
      <Navbar />
      
      {/* Hero Section */}
      <div className="bg-blue-600 text-white py-16">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="text-center">
            <h1 className="text-4xl md:text-6xl font-bold mb-4">
              BlockMarket
            </h1>
            <p className="text-xl md:text-2xl mb-8">
              Decentralized Campaigns & Marketplace
            </p>
            <div className="flex flex-col sm:flex-row gap-4 justify-center">
              <Link
                href="/create-campaign"
                className="bg-white text-blue-600 px-6 py-3 rounded-lg font-semibold hover:bg-gray-100 transition-colors"
              >
                Create Campaign
              </Link>
              <Link
                href="/list-product"
                className="border-2 border-white text-white px-6 py-3 rounded-lg font-semibold hover:bg-white hover:text-blue-600 transition-colors"
              >
                List Product
              </Link>
            </div>
          </div>
        </div>
      </div>

      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-12">
        {loading ? (
          <div className="text-center py-12">
            <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-blue-600 mx-auto"></div>
            <p className="mt-4 text-gray-600">Loading...</p>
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
              onClick={loadData}
              className="mt-6 bg-blue-600 text-white px-6 py-3 rounded-lg font-semibold hover:bg-blue-700 transition-colors"
            >
              Retry
            </button>
          </div>
        ) : (
          <>
            {/* Featured Campaigns */}
            <section className="mb-16">
              <div className="flex justify-between items-center mb-8">
                <h2 className="text-3xl font-bold text-gray-900">Featured Campaigns</h2>
                <Link
                  href="/campaigns"
                  className="text-blue-600 hover:text-blue-800 font-medium"
                >
                  View All →
                </Link>
              </div>
              
              {campaigns.length === 0 ? (
                <div className="text-center py-12 bg-white rounded-lg shadow">
                  <p className="text-gray-500">No campaigns available</p>
                  <Link
                    href="/create-campaign"
                    className="text-blue-600 hover:text-blue-800 font-medium mt-2 inline-block"
                  >
                    Create the first campaign →
                  </Link>
                </div>
              ) : (
                <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
                  {campaigns.map((campaign, index) => (
                    <div key={campaign?.id?.toString() || index} className="bg-white rounded-lg shadow-md overflow-hidden">
                      {campaign?.imageUrl && (
                        <Image
                          src={campaign.imageUrl}
                          alt={campaign.title || 'Campaign'}
                          width={400}
                          height={200}
                          className="w-full h-48 object-cover"
                        />
                      )}
                      <div className="p-6">
                        <h3 className="text-xl font-semibold mb-2">{campaign?.title || 'Untitled Campaign'}</h3>
                        <p className="text-gray-600 mb-4 line-clamp-2">{campaign?.description || 'No description'}</p>
                        
                        <div className="mb-4">
                          <div className="flex justify-between text-sm text-gray-600 mb-1">
                            <span>Progress</span>
                            <span>{formatEther(campaign?.raisedAmount)} / {formatEther(campaign?.goalAmount)} ETH</span>
                          </div>
                          <div className="w-full bg-gray-200 rounded-full h-2">
                            <div
                              className="bg-blue-600 h-2 rounded-full"
                              style={{ width: `${calculateProgress(campaign?.raisedAmount, campaign?.goalAmount)}%` }}
                            ></div>
                          </div>
                        </div>
                        
                        <Link
                          href={`/campaigns/${campaign?.id?.toString() || '0'}`}
                          className="block w-full text-center bg-blue-600 text-white py-2 rounded-md hover:bg-blue-700 transition-colors"
                        >
                          View Campaign
                        </Link>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </section>

            {/* Featured Products */}
            <section>
              <div className="flex justify-between items-center mb-8">
                <h2 className="text-3xl font-bold text-gray-900">Featured Products</h2>
                <Link
                  href="/marketplace"
                  className="text-blue-600 hover:text-blue-800 font-medium"
                >
                  View All →
                </Link>
              </div>
              
              {products.length === 0 ? (
                <div className="text-center py-12 bg-white rounded-lg shadow">
                  <p className="text-gray-500">No products available</p>
                  <Link
                    href="/list-product"
                    className="text-blue-600 hover:text-blue-800 font-medium mt-2 inline-block"
                  >
                    List the first product →
                  </Link>
                </div>
              ) : (
                <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
                  {products.map((product, index) => (
                    <div key={product?.id?.toString() || index} className="bg-white rounded-lg shadow-md overflow-hidden">
                      {product?.imageUrl && (
                        <Image
                          src={product.imageUrl}
                          alt={product.title || 'Product'}
                          width={400}
                          height={200}
                          className="w-full h-48 object-cover"
                        />
                      )}
                      <div className="p-6">
                        <h3 className="text-xl font-semibold mb-2">{product?.title || 'Untitled Product'}</h3>
                        <p className="text-gray-600 mb-4 line-clamp-2">{product?.description || 'No description'}</p>
                        
                        <div className="flex justify-between items-center">
                          <span className="text-2xl font-bold text-blue-600">
                            {formatEther(product?.price)} ETH
                          </span>
                          <Link
                            href={`/marketplace/${product?.id?.toString() || '0'}`}
                            className="bg-blue-600 text-white px-4 py-2 rounded-md hover:bg-blue-700 transition-colors"
                          >
                            View Product
                          </Link>
                        </div>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </section>
          </>
        )}
      </div>
    </div>
  );
}
