// This setup uses Hardhat Ignition to manage smart contract deployments.
// Learn more about it at https://hardhat.org/ignition

import { buildModule } from "@nomicfoundation/hardhat-ignition/modules";

// Module to deploy both Campaign and Marketplace contracts
const DeployModule = buildModule("DeployModule", (m) => {
  // Deploy the Campaign contract
  // No constructor parameters needed for Campaign contract
  const campaign = m.contract("Campaign", []);

  // Deploy the Marketplace contract
  // No constructor parameters needed (constructor sets msg.sender as platform owner)
  const marketplace = m.contract("Marketplace", []);

  // Return both deployed contract instances
  return { campaign, marketplace };
});

export default DeployModule;
