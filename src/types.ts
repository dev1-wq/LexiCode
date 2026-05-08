export interface WordData {
  word: string;
  definition: string;
  detailedExplanation: string;
  pronunciation: string;
  category: string;
  examples: string[];
  codeExample?: string;
  synonyms: string[];
  useCases: string[];
  relatedConcepts: string[];
  summary: string;
  references: string[];
  imageUrl?: string | null;
}

export type Category = 
  | 'All' 
  | 'Data Structures' 
  | 'Algorithms' 
  | 'Web Development' 
  | 'AI & ML' 
  | 'Systems & Networking'
  | 'General';
