export interface CurrentAccount {
	fullName: string | null;
	primaryEmail: { address: string };
}

export interface CurrentAccountResponseBody {
	data: CurrentAccount;
}
