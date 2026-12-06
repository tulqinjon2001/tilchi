export type ByteRange = { start: number; end?: number };

export type StoredObject = {
  body: ReadableStream<Uint8Array>;
  contentType: string;
  /** Size of the whole object. */
  size: number;
  /** Inclusive byte window actually returned by `body`. */
  start: number;
  end: number;
  partial: boolean;
};

/** Where uploaded files live. Keys are produced by `newKey`, never from user input. */
export interface StorageProvider {
  put(key: string, data: Uint8Array, contentType: string): Promise<void>;
  get(key: string, range?: ByteRange): Promise<StoredObject | null>;
  delete(key: string): Promise<void>;
}
