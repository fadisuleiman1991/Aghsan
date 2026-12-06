import type { Dispatch, SetStateAction } from "react";

export type Setter<T> = Dispatch<SetStateAction<T>>;
export type Run = (work: () => Promise<void>) => Promise<boolean>;
export type Refresh = () => Promise<unknown>;
export type Translate = (message: string, ...args: unknown[]) => string;
export type RequestLeave = (action: () => void | Promise<void>) => void;
export type OpenTree = (id: string, force?: boolean) => Promise<void>;
