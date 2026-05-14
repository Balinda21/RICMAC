import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import api from '@/lib/axios';
import { toast } from 'sonner';

export function useGet<T>(queryKey: unknown[], url: string, options?: { enabled?: boolean }) {
  return useQuery<T>({
    queryKey,
    queryFn: async () => {
      const { data } = await api.get(url);
      return data.data;
    },
    ...options,
  });
}

export function usePost<TData, TVariables>(
  url: string,
  options?: {
    onSuccess?: (data: TData) => void;
    onError?: (error: unknown) => void;
    invalidateKeys?: unknown[][];
    successMessage?: string;
    errorMessage?: string;
  }
) {
  const qc = useQueryClient();
  return useMutation<TData, unknown, TVariables>({
    mutationFn: async (body) => {
      const { data } = await api.post(url, body);
      return data.data;
    },
    onSuccess: (data) => {
      if (options?.successMessage) toast.success(options.successMessage);
      options?.invalidateKeys?.forEach((key) => qc.invalidateQueries({ queryKey: key }));
      options?.onSuccess?.(data);
    },
    onError: (err) => {
      const msg = (err as { response?: { data?: { error?: string } } })?.response?.data?.error
        ?? options?.errorMessage ?? 'Something went wrong';
      toast.error(msg);
      options?.onError?.(err);
    },
  });
}

export function usePut<TData, TVariables>(
  urlFn: (vars: TVariables) => string,
  options?: {
    onSuccess?: (data: TData) => void;
    invalidateKeys?: unknown[][];
    successMessage?: string;
  }
) {
  const qc = useQueryClient();
  return useMutation<TData, unknown, TVariables>({
    mutationFn: async (body) => {
      const { data } = await api.put(urlFn(body), body);
      return data.data;
    },
    onSuccess: (data) => {
      if (options?.successMessage) toast.success(options.successMessage);
      options?.invalidateKeys?.forEach((key) => qc.invalidateQueries({ queryKey: key }));
      options?.onSuccess?.(data);
    },
    onError: (err) => {
      const msg = (err as { response?: { data?: { error?: string } } })?.response?.data?.error ?? 'Update failed';
      toast.error(msg);
    },
  });
}

export function useDelete(
  urlFn: (id: string) => string,
  options?: { invalidateKeys?: unknown[][]; successMessage?: string }
) {
  const qc = useQueryClient();
  return useMutation<void, unknown, string>({
    mutationFn: async (id) => {
      await api.delete(urlFn(id));
    },
    onSuccess: () => {
      if (options?.successMessage) toast.success(options.successMessage);
      options?.invalidateKeys?.forEach((key) => qc.invalidateQueries({ queryKey: key }));
    },
    onError: (err) => {
      const msg = (err as { response?: { data?: { error?: string } } })?.response?.data?.error ?? 'Delete failed';
      toast.error(msg);
    },
  });
}
