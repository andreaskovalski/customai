declare module 'word-extractor' {
  export interface ExtractedDocument {
    getBody(): string;
  }

  export default class WordExtractor {
    extract(filePath: string): Promise<ExtractedDocument>;
  }
}
