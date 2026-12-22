import bcrypt from "bcryptjs";
import { AccountStatus } from "../generated/prisma/enums.js";

export type LoginInput = {
  username: string;
  password: string;
};

export type LoginAccount = {
  id: string;
  username: string;
  passwordHash: string;
  status: AccountStatus;
};

export type LoginReader = {
  findByUsername(username: string): Promise<LoginAccount | null>;
};

export class InvalidCredentialsError extends Error {
  constructor() {
    super("Invalid username or password.");
    this.name = "InvalidCredentialsError";
  }
}

export class ConsentRequiredError extends Error {
  constructor() {
    super("Guardian consent is required before full access.");
    this.name = "ConsentRequiredError";
  }
}

export function createLoginService(
  loginReader: LoginReader,
  comparePassword: (password: string, passwordHash: string) => Promise<boolean> =
    (password, passwordHash) => bcrypt.compare(password, passwordHash)
) {
  return async function loginStudent(input: LoginInput) {
    const account = await loginReader.findByUsername(input.username);

    if (
      !account ||
      !(await comparePassword(input.password, account.passwordHash))
    ) {
      throw new InvalidCredentialsError();
    }

    if (account.status === AccountStatus.PENDING_GUARDIAN_CONSENT) {
      throw new ConsentRequiredError();
    }

    if (account.status !== AccountStatus.ACTIVE) {
      throw new InvalidCredentialsError();
    }

    return {
      id: account.id,
      username: account.username
    };
  };
}
