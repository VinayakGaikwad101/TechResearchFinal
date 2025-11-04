# terminal 1

cd blockchain
npx hardhat node

# terminal 2

cd blockchain
npx hardhat ignition deploy ./ignition/modules/Deploy.ts --network localhost

# terminal 3 (In the root directory)

npm run dev
