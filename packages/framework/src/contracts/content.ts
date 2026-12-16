/** Optional product content lifecycle. Business payload schemas remain product-owned. */
export type ProductContentState = "draft" | "published" | "archived";
export interface ProductContentDraft<T> {
  readonly title: string;
  readonly summary: string;
  readonly data: T;
}
export interface ProductContentVersion<T> extends ProductContentDraft<T> {
  readonly id: string;
  readonly revision: number;
  readonly state: ProductContentState;
  readonly updatedAt: string;
  readonly published:
    (ProductContentDraft<T> & { readonly revision: number }) | null;
}
export type ProductContentCommand<T> = {
  readonly id: string;
  readonly expectedRevision: number;
  readonly requestId: string;
  readonly note: string;
} & (
  | { readonly kind: "save"; readonly draft: ProductContentDraft<T> }
  | { readonly kind: "publish" | "archive" }
  | { readonly kind: "restore"; readonly restoreRevision: number }
);
export interface ProductContentReceipt {
  readonly id: string;
  readonly requestId: string;
  readonly revision: number;
  readonly state: ProductContentState;
}
export class ProductContentError extends Error {
  constructor(
    readonly code:
      | "invalid_input"
      | "denied"
      | "conflict"
      | "not_found"
      | "unavailable"
      | "unknown_outcome",
  ) {
    super("Product content: " + code);
  }
}
export interface ProductContentAdapter<T> {
  list(signal: AbortSignal): Promise<readonly ProductContentVersion<T>[]>;
  history(
    id: string,
    signal: AbortSignal,
  ): Promise<readonly ProductContentVersion<T>[]>;
  apply(
    command: ProductContentCommand<T>,
    signal: AbortSignal,
  ): Promise<ProductContentReceipt>;
  reconcile(
    command: ProductContentCommand<T>,
    signal: AbortSignal,
  ): Promise<ProductContentReceipt | null>;
}
export interface ProductContentJournal<T> {
  read(): ProductContentCommand<T> | null;
  write(command: ProductContentCommand<T> | null): void;
}
