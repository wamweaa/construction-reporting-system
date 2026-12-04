import { createElement } from "react";
const G = globalThis;
export class QueryClient { constructor() {} }
export const QueryClientProvider = ({ children }) => children;
export const useQueryClient = () => ({ invalidateQueries() {}, setQueryData() {}, clear() {}, getQueryData() {} });
export const useQuery = ({ queryKey }) => {
  const k = queryKey[0];
  const err = (G.__errors || {})[k];
  return { data: err ? undefined : (G.__data || {})[k], isLoading: !!(G.__loading || []).includes(k), isFetching: false, error: err || null, refetch: async () => ({}) };
};
export const useMutation = () => ({ mutate() {}, mutateAsync: async () => ({}), isPending: false });
