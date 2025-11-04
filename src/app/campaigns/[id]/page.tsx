"use client";

import React, { useEffect, useState } from 'react';
import { useParams, useRouter } from 'next/navigation';
import { useWeb3 } from '@/contexts/Web3Context';
import { Campaign } from '@/contracts/config';
import { ethers } from 'ethers';
import Navbar from '@/components/Navbar';

export default function CampaignDetailPage() {
  const params = useParams();
  const router = useRouter();
  const { campaignContract, isConnected, account } = useWeb3();
  const [campaign, setCampaign] = useState<Campaign | null>(null);
  const [loading, setLoading] = useState(true);
  const [contributing, setContributing] = useState(false);
  const [withdrawing, setWithdrawing] = useState(false);
  const [cancelling, setCancelling] = useState(false);
  const [contributionAmount, setContributionAmount] = useState('');

  useEffect(() => {
    if (isConnected && campaignContract && params.id) {
      loadCampaign();
    }
  }, [isConnected, campaignContract, params.id]);

  const loadCampaign = async () => {
    try {
      setLoading(true);
      const campaignData = await campaignContract!.getCampaign(params.id);
      
      // Get contributors separately
      let contributors: string[] = [];
      try {
        contributors = await campaignContract!.getContributors(params.id);
      } catch (error) {
        console.log('No contributors for campaign', params.id);
      }
      
      const formattedCampaign: Campaign = {
        id: BigInt(params.id as string),
        owner: campaignData.owner,
        contributors: contributors,
        title: campaignData.title,
        description: campaignData.description,
        imageUrl: campaignData.imageUrl,
        goalAmount: campaignData.goalAmount,
        raisedAmount: campaignData.raisedAmount,
        deadline: campaignData.deadline,
        isActive: campaignData.isActive,
        goalReached: campaignData.goalReached,
      };
      
      setCampaign(formattedCampaign);
    } catch (error) {
      console.error('Error loading campaign:', error);
    } finally {
      setLoading(false);
    }
  };

  const handleContribute = async () => {
    if (!campaign || !campaignContract || !contributionAmount) return;

    try {
      setContributing(true);
      
      const amountWei = ethers.parseEther(contributionAmount);
      
      const tx = await campaignContract.contribute(campaign.id, {
        value: amountWei
      });

      console.log('Contribution transaction sent:', tx.hash);
      await tx.wait();
      console.log('Contribution confirmed');

      alert('Contribution successful!');
      setContributionAmount('');
      await loadCampaign(); // Reload to show updated amounts
      
    } catch (error: any) {
      console.error('Error contributing:', error);
      
      let errorMessage = 'Failed to contribute. Please try again.';
      
      if (error.reason) {
        errorMessage = error.reason;
      } else if (error.message) {
        if (error.message.includes('user rejected')) {
          errorMessage = 'Transaction was rejected by user';
        } else if (error.message.includes('insufficient funds')) {
          errorMessage = 'Insufficient funds for transaction';
        }
      }
      
      alert(errorMessage);
    } finally {
      setContributing(false);
    }
  };

  const handleWithdraw = async () => {
    if (!campaign || !campaignContract) return;

    try {
      setWithdrawing(true);
      
      const tx = await campaignContract.withdrawFunds(campaign.id);

      console.log('Withdraw transaction sent:', tx.hash);
      await tx.wait();
      console.log('Withdraw confirmed');

      alert('Funds withdrawn successfully!');
      await loadCampaign(); // Reload to show updated status
      
    } catch (error: any) {
      console.error('Error withdrawing:', error);
      
      let errorMessage = 'Failed to withdraw funds. Please try again.';
      
      if (error.reason) {
        errorMessage = error.reason;
      } else if (error.message) {
        if (error.message.includes('user rejected')) {
          errorMessage = 'Transaction was rejected by user';
        }
      }
      
      alert(errorMessage);
    } finally {
      setWithdrawing(false);
    }
  };

  const handleCancel = async () => {
    if (!campaign || !campaignContract) return;

    const confirmCancel = window.confirm(
      'Are you sure you want to cancel this campaign? This action cannot be undone and all contributors will be refunded.'
    );

    if (!confirmCancel) return;

    try {
      setCancelling(true);
      
      const tx = await campaignContract.cancelCampaign(campaign.id);

      console.log('Cancel transaction sent:', tx.hash);
      await tx.wait();
      console.log('Cancel confirmed');

      alert('Campaign cancelled successfully! All contributors have been refunded.');
      router.push('/campaigns');
      
    } catch (error: any) {
      console.error('Error cancelling campaign:', error);
      
      let errorMessage = 'Failed to cancel campaign. Please try again.';
      
      if (error.reason) {
        errorMessage = error.reason;
      } else if (error.message) {
        if (error.message.includes('user rejected')) {
          errorMessage = 'Transaction was rejected by user';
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

  const calculateProgress = (raised: bigint, goal: bigint) => {
    if (goal === BigInt(0)) return 0;
    return Math.min((Number(raised) / Number(goal)) * 100, 100);
  };

  const formatTimeLeft = (deadline: bigint) => {
    const now = Math.floor(Date.now() / 1000);
    const timeLeft = Number(deadline) - now;
    
    if (timeLeft <= 0) return 'Expired';
    
    const days = Math.floor(timeLeft / (24 * 60 * 60));
    const hours = Math.floor((timeLeft % (24 * 60 * 60)) / (60 * 60));
    const minutes = Math.floor((timeLeft % (60 * 60)) / 60);
    
    if (days > 0) return `${days} days left`;
    if (hours > 0) return `${hours} hours left`;
    if (minutes > 0) return `${minutes} minutes left`;
    return 'Less than 1 minute left';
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
              Please connect your wallet to view campaign details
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
            <p className="text-gray-600">Loading campaign details...</p>
          </div>
        </div>
      </div>
    );
  }

  if (!campaign) {
    return (
      <div className="min-h-screen bg-gray-50">
        <Navbar />
        <div className="flex items-center justify-center min-h-[calc(100vh-4rem)]">
          <div className="text-center">
            <h1 className="text-2xl font-bold text-gray-900 mb-4">
              Campaign Not Found
            </h1>
            <p className="text-gray-600 mb-6">
              The campaign you're looking for doesn't exist or has been removed.
            </p>
            <button
              onClick={() => router.push('/campaigns')}
              className="bg-blue-600 text-white px-6 py-3 rounded-lg font-semibold hover:bg-blue-700 transition-colors"
            >
              Back to Campaigns
            </button>
          </div>
        </div>
      </div>
    );
  }

  const isOwner = account?.toLowerCase() === campaign.owner.toLowerCase();
  const canContribute = campaign.isActive && !campaign.goalReached;
  const canWithdraw = isOwner && campaign.goalReached;
  const canCancel = isOwner && campaign.isActive && !campaign.goalReached;
  const progress = calculateProgress(campaign.raisedAmount, campaign.goalAmount);

  return (
    <div className="min-h-screen bg-gray-50">
      <Navbar />
      
      <div className="max-w-4xl mx-auto px-4 sm:px-6 lg:px-8 py-8">
        {/* Back Button */}
        <button
          onClick={() => router.back()}
          className="mb-6 flex items-center text-gray-600 hover:text-gray-900 transition-colors"
        >
          <svg className="w-5 h-5 mr-2" fill="none" stroke="currentColor" viewBox="0 0 24 24">
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M15 19l-7-7 7-7" />
          </svg>
          Back to Campaigns
        </button>

        <div className="bg-white rounded-lg shadow-md overflow-hidden">
          {/* Image Section */}
          {campaign.imageUrl && (
            <div className="w-full h-64 md:h-80">
              <img
                src={campaign.imageUrl}
                alt={campaign.title}
                className="w-full h-full object-cover"
              />
            </div>
          )}

          <div className="p-8">
            {/* Header */}
            <div className="flex flex-col md:flex-row md:justify-between md:items-start mb-6">
              <div className="mb-4 md:mb-0">
                <h1 className="text-3xl font-bold text-gray-900 mb-2">{campaign.title}</h1>
                <div className="flex items-center space-x-4 text-sm text-gray-500">
                  <span>By {formatAddress(campaign.owner)}</span>
                  {isOwner && <span className="text-blue-600 font-medium">(You)</span>}
                </div>
              </div>
              
              <div className="flex space-x-2">
                <span className={`px-3 py-1 text-sm rounded-full ${
                  campaign.goalReached 
                    ? 'bg-green-100 text-green-800' 
                    : campaign.isActive 
                    ? 'bg-blue-100 text-blue-800' 
                    : 'bg-gray-100 text-gray-800'
                }`}>
                  {campaign.goalReached ? 'Goal Reached' : campaign.isActive ? 'Active' : 'Inactive'}
                </span>
              </div>
            </div>

            {/* Description */}
            <p className="text-gray-600 mb-8 text-lg leading-relaxed">
              {campaign.description}
            </p>

            {/* Progress Section */}
            <div className="mb-8">
              <div className="flex justify-between items-center mb-2">
                <span className="text-sm font-medium text-gray-700">Progress</span>
                <span className="text-sm text-gray-500">
                  {formatEther(campaign.raisedAmount)} / {formatEther(campaign.goalAmount)} ETH
                </span>
              </div>
              
              <div className="w-full bg-gray-200 rounded-full h-3 mb-4">
                <div
                  className="bg-blue-600 h-3 rounded-full transition-all duration-300"
                  style={{ width: `${progress}%` }}
                ></div>
              </div>

              <div className="grid grid-cols-2 md:grid-cols-4 gap-4 text-center">
                <div>
                  <p className="text-2xl font-bold text-blue-600">
                    {formatEther(campaign.raisedAmount)}
                  </p>
                  <p className="text-sm text-gray-500">ETH Raised</p>
                </div>
                <div>
                  <p className="text-2xl font-bold text-gray-900">
                    {campaign.contributors.length}
                  </p>
                  <p className="text-sm text-gray-500">Contributors</p>
                </div>
                <div>
                  <p className="text-2xl font-bold text-gray-900">
                    {Math.round(progress)}%
                  </p>
                  <p className="text-sm text-gray-500">Complete</p>
                </div>
                <div>
                  <p className="text-2xl font-bold text-gray-900">
                    {formatTimeLeft(campaign.deadline)}
                  </p>
                  <p className="text-sm text-gray-500">Time Left</p>
                </div>
              </div>
            </div>

            {/* Action Section */}
            <div className="border-t pt-8">
              {canContribute && (
                <div className="mb-6">
                  <h3 className="text-lg font-semibold mb-4">Contribute to this Campaign</h3>
                  <div className="flex gap-4">
                    <input
                      type="number"
                      step="0.001"
                      min="0"
                      value={contributionAmount}
                      onChange={(e) => setContributionAmount(e.target.value)}
                      placeholder="Amount in ETH"
                      className="flex-1 px-4 py-3 border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500"
                    />
                    <button
                      onClick={handleContribute}
                      disabled={contributing || !contributionAmount || parseFloat(contributionAmount) <= 0}
                      className="bg-blue-600 text-white px-6 py-3 rounded-lg font-semibold hover:bg-blue-700 disabled:bg-blue-400 transition-colors"
                    >
                      {contributing ? 'Contributing...' : 'Contribute'}
                    </button>
                  </div>
                </div>
              )}

              {canWithdraw && (
                <div className="mb-6">
                  <h3 className="text-lg font-semibold mb-4">Withdraw Funds</h3>
                  <p className="text-gray-600 mb-4">
                    Congratulations! Your campaign has reached its goal. You can now withdraw the funds.
                  </p>
                  <button
                    onClick={handleWithdraw}
                    disabled={withdrawing}
                    className="bg-green-600 text-white px-6 py-3 rounded-lg font-semibold hover:bg-green-700 disabled:bg-green-400 transition-colors"
                  >
                    {withdrawing ? 'Withdrawing...' : `Withdraw ${formatEther(campaign.raisedAmount)} ETH`}
                  </button>
                </div>
              )}

              {canCancel && (
                <div className="mb-6">
                  <h3 className="text-lg font-semibold mb-4">Cancel Campaign</h3>
                  <p className="text-gray-600 mb-4">
                    You can cancel this campaign if needed. All contributors will be automatically refunded.
                  </p>
                  <button
                    onClick={handleCancel}
                    disabled={cancelling}
                    className="bg-red-600 text-white px-6 py-3 rounded-lg font-semibold hover:bg-red-700 disabled:bg-red-400 transition-colors"
                  >
                    {cancelling ? 'Cancelling...' : 'Cancel Campaign'}
                  </button>
                </div>
              )}

              {!campaign.isActive && !campaign.goalReached && (
                <div className="text-center py-6 bg-gray-50 rounded-lg">
                  <p className="text-gray-600">This campaign has ended without reaching its goal.</p>
                </div>
              )}

              {campaign.goalReached && !isOwner && (
                <div className="text-center py-6 bg-green-50 rounded-lg">
                  <p className="text-green-800 font-medium">
                    🎉 This campaign has successfully reached its goal!
                  </p>
                </div>
              )}

              {isOwner && campaign.isActive && !campaign.goalReached && (
                <div className="text-center py-4 bg-yellow-50 rounded-lg">
                  <p className="text-yellow-800 text-sm">You are the owner of this campaign</p>
                </div>
              )}
            </div>

            {/* Campaign Details */}
            <div className="border-t pt-6 mt-6">
              <h3 className="text-lg font-semibold mb-4">Campaign Details</h3>
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4 text-sm">
                <div className="flex justify-between">
                  <span className="text-gray-500">Campaign ID:</span>
                  <span className="font-mono text-gray-900">{campaign.id.toString()}</span>
                </div>
                <div className="flex justify-between">
                  <span className="text-gray-500">Goal Amount:</span>
                  <span className="text-gray-900">{formatEther(campaign.goalAmount)} ETH</span>
                </div>
                <div className="flex justify-between">
                  <span className="text-gray-500">Deadline:</span>
                  <span className="text-gray-900">{formatDate(campaign.deadline)}</span>
                </div>
                <div className="flex justify-between">
                  <span className="text-gray-500">Owner:</span>
                  <span className="font-mono text-gray-900">{formatAddress(campaign.owner)}</span>
                </div>
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
