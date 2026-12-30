import { storageContract } from './contract';
import { MemoryStorage } from './memory';

storageContract('記憶體', async () => new MemoryStorage());
