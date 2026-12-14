import { createEVM } from '@ethereumjs/evm';
import { createBlock } from '@ethereumjs/block';
import { Common, Mainnet, Hardfork } from '@ethereumjs/common';
import { createAddressFromString, hexToBytes } from '@ethereumjs/util';

// 只在当前进程的内存中执行字节码。调用者和区块时间由练习指定，不使用私钥。
export const accounts = ['a', 'b', 'c'].map(c => '0x' + c.repeat(40));
export async function createLab(ethers) {
  const common = new Common({ chain: Mainnet, hardfork: Hardfork.Shanghai });
  const evm = await createEVM({ common });
  let timestamp = 1700000000n;
  async function execute(abi, from, data, to, isStatic = false) {
    const block = createBlock({ header: { timestamp } }, { common });
    const { createdAddress, execResult } = await evm.runCall({
      block, caller: createAddressFromString(from), to, data: hexToBytes(data),
      gasLimit: 5000000n, isStatic
    });
    if (execResult.exceptionError) {
      const error = execResult.returnValue.length ? abi.parseError(execResult.returnValue) : null;
      throw new Error(error?.args[0] || execResult.exceptionError.error);
    }
    return { createdAddress, result: execResult.returnValue };
  }
  function advance(seconds) {
    if (seconds < 0) throw new Error('时间只能前进');
    timestamp += BigInt(seconds);
  }
  async function deploy(artifact) {
    const abi = new ethers.Interface(artifact.abi);
    const { createdAddress } = await execute(abi, accounts[0], artifact.bytecode);
    if (!createdAddress) throw new Error('部署失败');
    return {
      address: createdAddress.toString(), advance,
      async call(from, name, ...args) {
        const data = abi.encodeFunctionData(name, args);
        const { result } = await execute(abi, from, data, createdAddress, abi.getFunction(name).constant);
        return abi.decodeFunctionResult(name, result);
      }
    };
  }
  return { deploy, advance };
}

export async function deploy(artifact, ethers) {
  const lab = await createLab(ethers);
  return lab.deploy(artifact);
}
