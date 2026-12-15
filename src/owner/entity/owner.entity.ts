import {
  Column,
  Entity,
  PrimaryGeneratedColumn,
  CreateDateColumn,
  UpdateDateColumn,
  OneToMany,
} from 'typeorm';
import { Exclude } from 'class-transformer';
import { ToolEntity } from './tool.entity';

@Entity('owner')
export class OwnerEntity {
  @PrimaryGeneratedColumn()
  id!: number;

  @Column({
    type: 'character varying',
    length: 150,
  })
  name!: string;

  @Column({ unique: true })
  email!: string;

  // Never loaded unless asked for (login), never serialized
  @Exclude()
  @Column({ select: false })
  password!: string;

  @Column({ unique: true })
  phone!: string;

  // Optional: an owner can register without a picture.
  @Column({ type: 'character varying', nullable: true })
  profile_image!: string | null;

  @Column({
    type: 'character varying',
    default: 'owner',
  })
  role!: string;

  @Column({
    name: 'nid_number',
    type: 'bigint',
  })
  nidNumber!: string;

  @CreateDateColumn({
    name: 'created_at',
  })
  created_at!: Date;

  @UpdateDateColumn({
    name: 'updated_at',
  })
  updated_at!: Date;

  @OneToMany(() => ToolEntity, (tool) => tool.owner, { cascade: true })
  tools: ToolEntity[] | undefined;
}
