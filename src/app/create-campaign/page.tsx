"use client";

import React, { useState } from 'react';
import { useRouter } from 'next/navigation';
import { useWeb3 } from '@/contexts/Web3Context';
import { ethers } from 'ethers';
import Navbar from '@/components/Navbar';
import ImageUpload from '@/components/ImageUpload';

export default function CreateCampaignPage() {
  const { campaignContract, isConnected, account } = useWeb3();
  const router = useRouter();
  
  const [formData, setFormData] = useState({
    title: '',
    description: '',
    imageUrl: '',
    goalAmount: '',
    durationInDays: '30'
  });
  const [loading, setLoading] = useState(false);
  const [errors, setErrors] = useState<Record<string, string>>({});

  const handleInputChange = (e: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement | HTMLSelectElement>) => {
    const { name, value } = e.target;
    setFormData(prev => ({
      ...prev,
      [name]: value
    }));
    
    // Clear error when user starts typing
    if (errors[name]) {
      setErrors(prev => ({
        ...prev,
        [name]: ''
      }));
    }
  };

  const validateForm = () => {
    const newErrors: Record<string, string> = {};

    if (!formData.title.trim()) {
      newErrors.title = 'Title is required';
    }

    if (!formData.description.trim()) {
      newErrors.description = 'Description is required';
    }

    if (!formData.goalAmount || parseFloat(formData.goalAmount) <= 0) {
      newErrors.goalAmount = 'Goal amount must be greater than 0';
    }

    if (!formData.durationInDays || parseInt(formData.durationInDays) <= 0) {
      newErrors.durationInDays = 'Duration must be greater than 0';
    }

    setErrors(newErrors);
    return Object.keys(newErrors).length === 0;
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    
    if (!isConnected || !campaignContract) {
      alert('Please connect your wallet first');
      return;
    }

    if (!validateForm()) {
      return;
    }

    try {
      setLoading(true);

      const goalAmountWei = ethers.parseEther(formData.goalAmount);
      const duration = parseInt(formData.durationInDays);

      console.log('Creating campaign with:', {
        title: formData.title,
        description: formData.description,
        imageUrl: formData.imageUrl || '',
        goalAmount: goalAmountWei.toString(),
        duration
      });

      const tx = await campaignContract.createCampaign(
        formData.title,
        formData.description,
        formData.imageUrl || '',
        goalAmountWei,
        duration
      );

      console.log('Transaction sent:', tx.hash);
      
      // Wait for transaction to be mined
      const receipt = await tx.wait();
      console.log('Transaction confirmed:', receipt);

      alert('Campaign created successfully!');
      router.push('/campaigns');
      
    } catch (error: any) {
      console.error('Error creating campaign:', error);
      
      let errorMessage = 'Failed to create campaign. Please try again.';
      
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
      setLoading(false);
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
              Please connect your wallet to create a campaign
            </p>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-gray-50">
      <Navbar />
      
      <div className="max-w-2xl mx-auto px-4 sm:px-6 lg:px-8 py-8">
        <div className="bg-white rounded-lg shadow-md p-6">
          <h1 className="text-3xl font-bold text-gray-900 mb-6">Create Campaign</h1>
          
          <form onSubmit={handleSubmit} className="space-y-6">
            {/* Title */}
            <div>
              <label htmlFor="title" className="block text-sm font-medium text-gray-700 mb-2">
                Campaign Title *
              </label>
              <input
                type="text"
                id="title"
                name="title"
                value={formData.title}
                onChange={handleInputChange}
                className={`w-full px-3 py-2 border rounded-md shadow-sm focus:outline-none focus:ring-2 focus:ring-blue-500 ${
                  errors.title ? 'border-red-500' : 'border-gray-300'
                }`}
                placeholder="Enter campaign title"
              />
              {errors.title && <p className="mt-1 text-sm text-red-600">{errors.title}</p>}
            </div>

            {/* Description */}
            <div>
              <label htmlFor="description" className="block text-sm font-medium text-gray-700 mb-2">
                Description *
              </label>
              <textarea
                id="description"
                name="description"
                rows={4}
                value={formData.description}
                onChange={handleInputChange}
                className={`w-full px-3 py-2 border rounded-md shadow-sm focus:outline-none focus:ring-2 focus:ring-blue-500 ${
                  errors.description ? 'border-red-500' : 'border-gray-300'
                }`}
                placeholder="Describe your campaign"
              />
              {errors.description && <p className="mt-1 text-sm text-red-600">{errors.description}</p>}
            </div>

            {/* Image Upload */}
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-2">
                Campaign Image (Optional)
              </label>
              <ImageUpload
                onImageUpload={(imageUrl) => setFormData(prev => ({ ...prev, imageUrl }))}
                currentImageUrl={formData.imageUrl}
              />
            </div>

            {/* Goal Amount */}
            <div>
              <label htmlFor="goalAmount" className="block text-sm font-medium text-gray-700 mb-2">
                Goal Amount (ETH) *
              </label>
              <input
                type="number"
                id="goalAmount"
                name="goalAmount"
                step="0.001"
                min="0"
                value={formData.goalAmount}
                onChange={handleInputChange}
                className={`w-full px-3 py-2 border rounded-md shadow-sm focus:outline-none focus:ring-2 focus:ring-blue-500 ${
                  errors.goalAmount ? 'border-red-500' : 'border-gray-300'
                }`}
                placeholder="0.0"
              />
              {errors.goalAmount && <p className="mt-1 text-sm text-red-600">{errors.goalAmount}</p>}
            </div>

            {/* Duration */}
            <div>
              <label htmlFor="durationInDays" className="block text-sm font-medium text-gray-700 mb-2">
                Campaign Duration (Days) *
              </label>
              <select
                id="durationInDays"
                name="durationInDays"
                value={formData.durationInDays}
                onChange={handleInputChange}
                className={`w-full px-3 py-2 border rounded-md shadow-sm focus:outline-none focus:ring-2 focus:ring-blue-500 ${
                  errors.durationInDays ? 'border-red-500' : 'border-gray-300'
                }`}
              >
                <option value="7">7 days</option>
                <option value="14">14 days</option>
                <option value="30">30 days</option>
                <option value="60">60 days</option>
                <option value="90">90 days</option>
              </select>
              {errors.durationInDays && <p className="mt-1 text-sm text-red-600">{errors.durationInDays}</p>}
            </div>

            {/* Submit Button */}
            <div className="flex gap-4">
              <button
                type="button"
                onClick={() => router.back()}
                className="flex-1 px-4 py-2 border border-gray-300 text-gray-700 rounded-md hover:bg-gray-50 transition-colors"
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={loading}
                className="flex-1 px-4 py-2 bg-blue-600 text-white rounded-md hover:bg-blue-700 disabled:bg-blue-400 transition-colors"
              >
                {loading ? 'Creating...' : 'Create Campaign'}
              </button>
            </div>
          </form>

          {/* Info Box */}
          <div className="mt-6 p-4 bg-blue-50 rounded-md">
            <h3 className="text-sm font-medium text-blue-900 mb-2">Important Notes:</h3>
            <ul className="text-sm text-blue-800 space-y-1">
              <li>• You will need to pay gas fees to create the campaign</li>
              <li>• Once created, the campaign details cannot be modified</li>
              <li>• You can withdraw funds only after the goal is reached</li>
              <li>• Contributors can contribute any amount towards your goal</li>
            </ul>
          </div>
        </div>
      </div>
    </div>
  );
}
