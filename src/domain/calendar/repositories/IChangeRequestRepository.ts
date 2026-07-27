// src/domain/calendar/repositories/IChangeRequestRepository.ts
import type {
  ChangeRequest,
  CreateChangeRequestInput,
  UpdateChangeRequestInput,
} from '../entities/change-request';

export interface IChangeRequestRepository {
  findAll(): Promise<ChangeRequest[]>;
  findById(id: string): Promise<ChangeRequest | null>;
  findPending(): Promise<ChangeRequest[]>;
  create(input: CreateChangeRequestInput): Promise<ChangeRequest>;
  update(id: string, input: UpdateChangeRequestInput): Promise<ChangeRequest>;
}
