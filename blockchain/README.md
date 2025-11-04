when contracts changed:
cd blockchain; npx hardhat compile

to test (after compiled):
cd blockchain; npx hardhat test

if all tests pass, start hardhat network node(this gives 20 accounts and private keys):
cd blockchain; npx hardhat node

in a new terminal(keep the network node running), and note the 2 keys generated, and place them in contracts/config.ts:
cd blockchain; npx hardhat ignition deploy ./ignition/modules/Deploy.ts --network localhost
