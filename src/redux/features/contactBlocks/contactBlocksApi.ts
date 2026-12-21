import { baseApi } from "../../api/baseApi";

export interface ContactBlockUser {
  _id: string;
  name?: string;
  email?: string;
  role?: string;
  image?: string;
}

/** One refused attempt to share contact details in a photo or in text. */
export interface ContactBlock {
  _id: string;
  user?: ContactBlockUser | null;
  source: "photo" | "text";
  /** e.g. "bio", "quote message", "profile photo". */
  where: string;
  /** e.g. ["phone number", "email"]. */
  found: string[];
  /** The refused text (text only). */
  excerpt?: string;
  path?: string;
  createdAt: string;
}

export interface ContactBlockSummary {
  total: number;
  last7Days: number;
  photos: number;
  text: number;
  repeatOffenders: Array<{ attempts: number; lastAt: string; user: ContactBlockUser }>;
}

export interface ContactBlocksParams {
  page?: number;
  limit?: number;
  source?: "photo" | "text";
  user?: string;
}

export const contactBlocksApi = baseApi.injectEndpoints({
  endpoints: (builder) => ({
    getContactBlocks: builder.query<
      { success: boolean; data: ContactBlock[]; pagination?: { page: number; limit: number; total: number; totalPage: number } },
      ContactBlocksParams
    >({
      query: (params) => ({ url: "/contact-blocks", method: "GET", params }),
      providesTags: [{ type: "ContactBlocks", id: "LIST" }],
    }),
    getContactBlockSummary: builder.query<{ success: boolean; data: ContactBlockSummary }, void>({
      query: () => ({ url: "/contact-blocks/summary", method: "GET" }),
      providesTags: [{ type: "ContactBlocks", id: "SUMMARY" }],
    }),
  }),
});

export const { useGetContactBlocksQuery, useGetContactBlockSummaryQuery } = contactBlocksApi;
