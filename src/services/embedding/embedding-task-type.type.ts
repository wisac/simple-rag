export const EMBEDDING_TASK_TYPE_DATA = {
   SEMANTIC_SIMILARITY: {
      description: 'Embeddings optimized to assess text similarity.',
      examples: ['Recommendation systems', 'duplicate detection'],
   },
   CLASSIFICATION: {
      description:
         'Embeddings optimized to classify texts according to preset labels.',
      examples: ['Sentiment analysis', 'spam detection'],
   },
   CLUSTERING: {
      description:
         'Embeddings optimized to cluster texts based on their similarities.',
      examples: [
         'Document organization',
         'market research',
         'anomaly detection',
      ],
   },
   RETRIEVAL_DOCUMENT: {
      description: 'Embeddings optimized for document search.',
      examples: ['Indexing articles, books, or web pages for search.'],
   },
   RETRIEVAL_QUERY: {
      description:
         'Embeddings optimized for general search queries. Use RETRIEVAL_QUERY for queries; RETRIEVAL_DOCUMENT for documents to be retrieved.',
      examples: ['Custom search'],
   },
   CODE_RETRIEVAL_QUERY: {
      description:
         'Embeddings optimized for retrieval of code blocks based on natural language queries. Use CODE_RETRIEVAL_QUERY for queries; RETRIEVAL_DOCUMENT for code blocks to be retrieved.',
      examples: ['Code suggestions and search'],
   },
   QUESTION_ANSWERING: {
      description:
         'Embeddings for questions in a question-answering system, optimized for finding documents that answer the question. Use QUESTION_ANSWERING for questions; RETRIEVAL_DOCUMENT for documents to be retrieved.',
      examples: ['Chatbox'],
   },
   FACT_VERIFICATION: {
      description:
         'Embeddings for statements that need to be verified, optimized for retrieving documents that contain evidence supporting or refuting the statement. Use FACT_VERIFICATION for the target text; RETRIEVAL_DOCUMENT for documents to be retrieved.',
      examples: ['Automated fact-checking systems'],
   },
} as const;

export type EmbeddingTaskType = keyof typeof EMBEDDING_TASK_TYPE_DATA;

export const DEFAULT_EMBEDDING_TASK_TYPE: EmbeddingTaskType = 'RETRIEVAL_QUERY';
