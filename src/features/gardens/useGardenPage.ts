import { useQuery, useQueryClient } from '@tanstack/react-query';
import { useEffect } from 'react';
import { useLocation, useNavigate, useParams } from 'react-router-dom';
import { getGarden } from '../../api/client';
import { useAuth } from '../auth/useAuth';
import { gardenPath } from './garden-path';

export function useGardenPage(subpage?: Parameters<typeof gardenPath>[1]) {
  const { id = '' } = useParams();
  const { session } = useAuth();
  const token = session?.access_token;
  const location = useLocation();
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const garden = useQuery({
    queryKey: ['garden', id, token],
    queryFn: ({ signal }) => getGarden(id, { accessToken: token!, signal }),
    enabled: Boolean(id && token),
    retry: false,
  });
  const response = garden.data;

  useEffect(() => {
    if (!response?.data.slug || response.data.slug === id) return;
    queryClient.setQueryData(['garden', response.data.slug, token], response);
    void navigate(
      {
        pathname: gardenPath(response.data, subpage),
        search: location.search,
        hash: location.hash,
      },
      { replace: true, state: location.state },
    );
  }, [
    id,
    location.hash,
    location.search,
    location.state,
    navigate,
    queryClient,
    response,
    subpage,
    token,
  ]);

  return { garden, reference: id };
}
