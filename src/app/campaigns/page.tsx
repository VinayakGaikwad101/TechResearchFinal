"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";
import { useWeb3 } from "@/contexts/Web3Context";
import { Campaign } from "@/contracts/config";
import { ethers } from "ethers";
import Navbar from "@/components/Navbar";

export default function CampaignsPage() {
  const { campaignContract, isConnected, account } = useWeb3();
  const [campaigns, setCampaigns] = useState<Campaign[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [filter, setFilter] = useState<
    "all" | "active" | "completed" | "inactive" | "owned"
  >("all");
  const [currentPage, setCurrentPage] = useState(1);
  const [itemsPerPage] = useState(9); // 3x3 grid on desktop
  const [isChangingPage, setIsChangingPage] = useState(false);

  useEffect(() => {
    if (isConnected && campaignContract) {
      loadCampaigns();
    }
  }, [isConnected, campaignContract, filter]);

  useEffect(() => {
    setCurrentPage(1); // Reset to first page when filter changes
  }, [filter]);

  const loadCampaigns = async () => {
    try {
      setLoading(true);
      setError(null);

      if (!campaignContract) {
        throw new Error("Campaign contract not available");
      }

      const campaignData = await campaignContract.getAllCampaigns();

      const formattedCampaigns = await Promise.all(
        campaignData.map(async (campaign: any, index: number) => {
          // Get contributors separately with error handling
          let contributors: string[] = [];
          try {
            contributors = await campaignContract.getContributors(index);
          } catch (error) {
            console.log("No contributors for campaign", index);
            contributors = [];
          }

          return {
            id: BigInt(index),
            owner: campaign.owner || "",
            contributors: contributors,
            title: campaign.title || "Untitled Campaign",
            description: campaign.description || "No description available",
            imageUrl: campaign.imageUrl || "",
            goalAmount: campaign.goalAmount || BigInt(0),
            raisedAmount: campaign.raisedAmount || BigInt(0),
            deadline: campaign.deadline || BigInt(0),
            isActive: campaign.isActive || false,
            goalReached: campaign.goalReached || false,
          };
        })
      );
      setCampaigns(formattedCampaigns);
    } catch (error) {
      console.error("Error loading campaigns:", error);
      setError(
        "Failed to load campaigns. Please make sure the Hardhat network is running and contracts are deployed."
      );
    } finally {
      setLoading(false);
    }
  };

  const filteredCampaigns = campaigns.filter((campaign) => {
    if (!campaign) return false;

    const now = Math.floor(Date.now() / 1000);
    const isExpired = Number(campaign.deadline) <= now;
    const isOwned = account?.toLowerCase() === campaign.owner?.toLowerCase();

    switch (filter) {
      case "all":
        return true;
      case "active":
        return campaign.isActive && !campaign.goalReached && !isExpired;
      case "completed":
        return campaign.goalReached;
      case "inactive":
        return !campaign.isActive || isExpired;
      case "owned":
        return isOwned;
      default:
        return true;
    }
  });

  // Pagination calculations
  const totalPages = Math.ceil(filteredCampaigns.length / itemsPerPage);
  const startIndex = (currentPage - 1) * itemsPerPage;
  const endIndex = startIndex + itemsPerPage;
  const currentCampaigns = filteredCampaigns.slice(startIndex, endIndex);

  const goToPage = async (page: number) => {
    setIsChangingPage(true);
    setCurrentPage(page);
    window.scrollTo({ top: 0, behavior: "smooth" });
    // Simulate loading time for better UX
    setTimeout(() => setIsChangingPage(false), 300);
  };

  const goToPrevious = () => {
    if (currentPage > 1 && !isChangingPage) {
      goToPage(currentPage - 1);
    }
  };

  const goToNext = () => {
    if (currentPage < totalPages && !isChangingPage) {
      goToPage(currentPage + 1);
    }
  };

  const getVisiblePages = () => {
    const delta = 2;
    const range = [];
    const rangeWithDots = [];

    for (
      let i = Math.max(2, currentPage - delta);
      i <= Math.min(totalPages - 1, currentPage + delta);
      i++
    ) {
      range.push(i);
    }

    if (currentPage - delta > 2) {
      rangeWithDots.push(1, "...");
    } else {
      rangeWithDots.push(1);
    }

    rangeWithDots.push(...range);

    if (currentPage + delta < totalPages - 1) {
      rangeWithDots.push("...", totalPages);
    } else {
      rangeWithDots.push(totalPages);
    }

    return rangeWithDots;
  };

  const formatEther = (value: bigint) => {
    try {
      return parseFloat(ethers.formatEther(value || BigInt(0))).toFixed(4);
    } catch {
      return "0.0000";
    }
  };

  const calculateProgress = (raised: bigint, goal: bigint) => {
    if (!goal || goal === BigInt(0)) return 0;
    return Math.min((Number(raised || BigInt(0)) / Number(goal)) * 100, 100);
  };

  const formatTimeLeft = (deadline: bigint) => {
    try {
      const now = Math.floor(Date.now() / 1000);
      const timeLeft = Number(deadline || BigInt(0)) - now;

      if (timeLeft <= 0) return "Expired";

      const days = Math.floor(timeLeft / (24 * 60 * 60));
      const hours = Math.floor((timeLeft % (24 * 60 * 60)) / (60 * 60));

      if (days > 0) return `${days} days left`;
      if (hours > 0) return `${hours} hours left`;
      return "Less than 1 hour left";
    } catch {
      return "Unknown";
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
              Please connect your wallet to view campaigns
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
          <h1 className="text-2xl sm:text-3xl font-bold text-gray-900">
            Campaigns
          </h1>

          <div className="flex flex-col sm:flex-row gap-4 w-full sm:w-auto">
            {/* Filter Buttons */}
            <div className="flex flex-wrap bg-gray-200 rounded-lg p-1 gap-1">
              <button
                onClick={() => setFilter("all")}
                className={`px-2 sm:px-3 py-2 rounded-md text-xs sm:text-sm font-medium transition-colors ${
                  filter === "all"
                    ? "bg-white text-blue-600 shadow-sm"
                    : "text-gray-600 hover:text-gray-900"
                }`}
              >
                All
              </button>
              <button
                onClick={() => setFilter("active")}
                className={`px-2 sm:px-3 py-2 rounded-md text-xs sm:text-sm font-medium transition-colors ${
                  filter === "active"
                    ? "bg-white text-blue-600 shadow-sm"
                    : "text-gray-600 hover:text-gray-900"
                }`}
              >
                Active
              </button>
              <button
                onClick={() => setFilter("completed")}
                className={`px-2 sm:px-3 py-2 rounded-md text-xs sm:text-sm font-medium transition-colors ${
                  filter === "completed"
                    ? "bg-white text-blue-600 shadow-sm"
                    : "text-gray-600 hover:text-gray-900"
                }`}
              >
                Completed
              </button>
              <button
                onClick={() => setFilter("inactive")}
                className={`px-2 sm:px-3 py-2 rounded-md text-xs sm:text-sm font-medium transition-colors ${
                  filter === "inactive"
                    ? "bg-white text-blue-600 shadow-sm"
                    : "text-gray-600 hover:text-gray-900"
                }`}
              >
                Inactive
              </button>
              <button
                onClick={() => setFilter("owned")}
                className={`px-2 sm:px-3 py-2 rounded-md text-xs sm:text-sm font-medium transition-colors ${
                  filter === "owned"
                    ? "bg-white text-blue-600 shadow-sm"
                    : "text-gray-600 hover:text-gray-900"
                }`}
              >
                My Campaigns
              </button>
            </div>

            <Link
              href="/create-campaign"
              className="bg-blue-600 text-white px-4 sm:px-6 py-2 sm:py-3 rounded-lg font-semibold hover:bg-blue-700 transition-colors text-center text-sm sm:text-base"
            >
              Create Campaign
            </Link>
          </div>
        </div>

        {loading ? (
          <div className="text-center py-12">
            <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-blue-600 mx-auto"></div>
            <p className="mt-4 text-gray-600">Loading campaigns...</p>
          </div>
        ) : error ? (
          <div className="text-center py-12 bg-white rounded-lg shadow">
            <div className="text-red-600 mb-4">
              <svg
                className="mx-auto h-12 w-12"
                fill="none"
                viewBox="0 0 24 24"
                stroke="currentColor"
              >
                <path
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  strokeWidth={2}
                  d="M12 9v2m0 4h.01m-6.938 4h13.856c1.54 0 2.502-1.667 1.732-2.5L13.732 4c-.77-.833-1.964-.833-2.732 0L3.732 16.5c-.77.833.192 2.5 1.732 2.5z"
                />
              </svg>
            </div>
            <h2 className="text-xl font-semibold text-gray-900 mb-2">
              Connection Error
            </h2>
            <p className="text-gray-500 mb-6">{error}</p>
            <div className="space-y-2">
              <p className="text-sm text-gray-600">To fix this issue:</p>
              <ol className="text-sm text-gray-600 text-left max-w-md mx-auto space-y-1">
                <li>
                  1. Make sure Hardhat network is running:{" "}
                  <code className="bg-gray-100 px-1 rounded">
                    npx hardhat node
                  </code>
                </li>
                <li>
                  2. Deploy contracts:{" "}
                  <code className="bg-gray-100 px-1 rounded">
                    npx hardhat ignition deploy ./ignition/modules/Deploy.ts
                    --network localhost
                  </code>
                </li>
                <li>3. Connect MetaMask to localhost:8545</li>
              </ol>
            </div>
            <button
              onClick={loadCampaigns}
              className="mt-6 bg-blue-600 text-white px-6 py-3 rounded-lg font-semibold hover:bg-blue-700 transition-colors"
            >
              Retry
            </button>
          </div>
        ) : filteredCampaigns.length === 0 ? (
          <div className="text-center py-12 bg-white rounded-lg shadow">
            <h2 className="text-xl font-semibold text-gray-900 mb-2">
              {campaigns.length === 0
                ? "No Campaigns Yet"
                : `No ${filter === "all" ? "" : filter} campaigns found`}
            </h2>
            <p className="text-gray-500 mb-6">
              {campaigns.length === 0
                ? "Be the first to create a campaign!"
                : filter === "owned"
                ? "You haven't created any campaigns yet."
                : `Try selecting a different filter or create a new campaign.`}
            </p>
            <Link
              href="/create-campaign"
              className="bg-blue-600 text-white px-6 py-3 rounded-lg font-semibold hover:bg-blue-700 transition-colors"
            >
              {campaigns.length === 0
                ? "Create First Campaign"
                : "Create Campaign"}
            </Link>
          </div>
        ) : (
          <>
            {/* Results Info */}
            <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center mb-6 gap-4">
              <p className="text-sm text-gray-600">
                Showing {startIndex + 1}-
                {Math.min(endIndex, filteredCampaigns.length)} of{" "}
                {filteredCampaigns.length} campaigns
              </p>
              <div className="text-sm text-gray-500">
                Page {currentPage} of {totalPages}
              </div>
            </div>

            {/* Responsive Grid */}
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4 sm:gap-6">
              {currentCampaigns.map((campaign, index) => (
                <div
                  key={campaign?.id?.toString() || index}
                  className="bg-white rounded-lg shadow-md overflow-hidden hover:shadow-lg transition-shadow"
                >
                  {campaign?.imageUrl && (
                    <img
                      src={campaign.imageUrl}
                      alt={campaign.title}
                      className="w-full h-48 object-cover"
                    />
                  )}
                  <div className="p-4 sm:p-6">
                    <div className="flex justify-between items-start mb-2">
                      <h3 className="text-lg sm:text-xl font-semibold text-gray-900 line-clamp-1 flex-1 mr-2">
                        {campaign?.title || "Untitled"}
                      </h3>
                      <span
                        className={`px-2 py-1 text-xs rounded-full whitespace-nowrap ${
                          campaign?.goalReached
                            ? "bg-green-100 text-green-800"
                            : campaign?.isActive
                            ? "bg-blue-100 text-blue-800"
                            : "bg-gray-100 text-gray-800"
                        }`}
                      >
                        {campaign?.goalReached
                          ? "Goal Reached"
                          : campaign?.isActive
                          ? "Active"
                          : "Inactive"}
                      </span>
                    </div>

                    <p className="text-gray-600 mb-4 line-clamp-2 text-sm sm:text-base">
                      {campaign?.description || "No description"}
                    </p>

                    <div className="mb-4">
                      <div className="flex justify-between text-xs sm:text-sm text-gray-600 mb-1">
                        <span>Progress</span>
                        <span className="font-medium">
                          {formatEther(campaign?.raisedAmount)} /{" "}
                          {formatEther(campaign?.goalAmount)} ETH
                        </span>
                      </div>
                      <div className="w-full bg-gray-200 rounded-full h-2">
                        <div
                          className="bg-blue-600 h-2 rounded-full transition-all duration-300"
                          style={{
                            width: `${calculateProgress(
                              campaign?.raisedAmount,
                              campaign?.goalAmount
                            )}%`,
                          }}
                        ></div>
                      </div>
                      <div className="flex justify-between text-xs sm:text-sm text-gray-500 mt-1">
                        <span>
                          {campaign?.contributors?.length || 0} contributors
                        </span>
                        <span>{formatTimeLeft(campaign?.deadline)}</span>
                      </div>
                    </div>

                    <Link
                      href={`/campaigns/${campaign?.id?.toString() || "0"}`}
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
                    disabled={currentPage === 1 || isChangingPage}
                    className={`px-3 py-2 rounded-md text-sm font-medium transition-colors flex items-center space-x-2 ${
                      currentPage === 1 || isChangingPage
                        ? "bg-gray-100 text-gray-400 cursor-not-allowed"
                        : "bg-white text-gray-700 hover:bg-gray-50 border border-gray-300"
                    }`}
                  >
                    {isChangingPage && currentPage > 1 && (
                      <svg
                        className="animate-spin h-4 w-4"
                        fill="none"
                        viewBox="0 0 24 24"
                      >
                        <circle
                          className="opacity-25"
                          cx="12"
                          cy="12"
                          r="10"
                          stroke="currentColor"
                          strokeWidth="4"
                        ></circle>
                        <path
                          className="opacity-75"
                          fill="currentColor"
                          d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4zm2 5.291A7.962 7.962 0 014 12H0c0 3.042 1.135 5.824 3 7.938l3-2.647z"
                        ></path>
                      </svg>
                    )}
                    <span>Previous</span>
                  </button>

                  {/* Page Numbers */}
                  <div className="hidden sm:flex items-center space-x-1">
                    {getVisiblePages().map((page, index) => (
                      <button
                        key={index}
                        onClick={() =>
                          typeof page === "number" &&
                          !isChangingPage &&
                          goToPage(page)
                        }
                        disabled={typeof page !== "number" || isChangingPage}
                        className={`px-3 py-2 rounded-md text-sm font-medium transition-colors flex items-center space-x-1 ${
                          page === currentPage
                            ? "bg-blue-600 text-white"
                            : typeof page === "number"
                            ? isChangingPage
                              ? "bg-gray-100 text-gray-400 cursor-not-allowed"
                              : "bg-white text-gray-700 hover:bg-gray-50 border border-gray-300"
                            : "bg-transparent text-gray-400 cursor-default"
                        }`}
                      >
                        {isChangingPage &&
                          typeof page === "number" &&
                          page !== currentPage && (
                            <svg
                              className="animate-spin h-3 w-3"
                              fill="none"
                              viewBox="0 0 24 24"
                            >
                              <circle
                                className="opacity-25"
                                cx="12"
                                cy="12"
                                r="10"
                                stroke="currentColor"
                                strokeWidth="4"
                              ></circle>
                              <path
                                className="opacity-75"
                                fill="currentColor"
                                d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4zm2 5.291A7.962 7.962 0 014 12H0c0 3.042 1.135 5.824 3 7.938l3-2.647z"
                              ></path>
                            </svg>
                          )}
                        <span>{page}</span>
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
                    disabled={currentPage === totalPages || isChangingPage}
                    className={`px-3 py-2 rounded-md text-sm font-medium transition-colors flex items-center space-x-2 ${
                      currentPage === totalPages || isChangingPage
                        ? "bg-gray-100 text-gray-400 cursor-not-allowed"
                        : "bg-white text-gray-700 hover:bg-gray-50 border border-gray-300"
                    }`}
                  >
                    <span>Next</span>
                    {isChangingPage && currentPage < totalPages && (
                      <svg
                        className="animate-spin h-4 w-4"
                        fill="none"
                        viewBox="0 0 24 24"
                      >
                        <circle
                          className="opacity-25"
                          cx="12"
                          cy="12"
                          r="10"
                          stroke="currentColor"
                          strokeWidth="4"
                        ></circle>
                        <path
                          className="opacity-75"
                          fill="currentColor"
                          d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4zm2 5.291A7.962 7.962 0 014 12H0c0 3.042 1.135 5.824 3 7.938l3-2.647z"
                        ></path>
                      </svg>
                    )}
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
