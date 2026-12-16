import { afterEach, describe, expect, it, vi } from 'vitest';

import { plantDatabasePayload, searchPlants } from './plants';

describe('plant catalogue', () => {
  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it('normalizes Spanish iNaturalist results with family details', async () => {
    const fetchMock = vi
      .fn()
      .mockResolvedValueOnce(
        new Response(
          JSON.stringify({
            results: [
              {
                id: 133395,
                name: 'Lavandula angustifolia',
                preferred_common_name: 'Lavanda',
                rank: 'species',
              },
            ],
          }),
          { status: 200 },
        ),
      )
      .mockResolvedValueOnce(
        new Response(
          JSON.stringify({
            results: [
              {
                id: 133395,
                name: 'Lavandula angustifolia',
                preferred_common_name: 'Lavanda',
                rank: 'species',
                ancestors: [{ name: 'Lamiaceae', rank: 'family' }],
                default_photo: {
                  square_url:
                    'https://inaturalist-open-data.s3.amazonaws.com/photos/157057/square.jpg',
                  attribution: '(c) David Midgley, some rights reserved (CC BY-NC)',
                  license_code: 'cc-by-nc',
                },
              },
            ],
          }),
          { status: 200 },
        ),
      );
    vi.stubGlobal('fetch', fetchMock);

    await expect(searchPlants('lavanda de prueba única')).resolves.toEqual({
      data: [
        {
          taxonId: 133395,
          scientificName: 'Lavandula angustifolia',
          commonName: 'Lavanda',
          rank: 'species',
          family: 'Lamiaceae',
          sourceUrl: 'https://www.inaturalist.org/taxa/133395',
          photoUrl: 'https://inaturalist-open-data.s3.amazonaws.com/photos/157057/square.jpg',
          photoAttribution: '(c) David Midgley, some rights reserved (CC BY-NC)',
          photoLicenseCode: 'cc-by-nc',
        },
      ],
    });
    expect(fetchMock).toHaveBeenCalledTimes(2);
  });

  it('serializes only the taxonomic snapshot stored in the database', () => {
    expect(
      plantDatabasePayload([
        {
          taxonId: 133395,
          scientificName: 'Lavandula angustifolia',
          commonName: 'Lavanda',
          rank: 'species',
          family: 'Lamiaceae',
          sourceUrl: 'https://www.inaturalist.org/taxa/133395',
          photoUrl: 'https://inaturalist-open-data.s3.amazonaws.com/photos/157057/square.jpg',
          photoAttribution: '(c) David Midgley, some rights reserved (CC BY-NC)',
          photoLicenseCode: 'cc-by-nc',
        },
      ]),
    ).toEqual([
      {
        taxon_id: 133395,
        scientific_name: 'Lavandula angustifolia',
        common_name: 'Lavanda',
        rank: 'species',
        family: 'Lamiaceae',
        photo_url: 'https://inaturalist-open-data.s3.amazonaws.com/photos/157057/square.jpg',
        photo_attribution: '(c) David Midgley, some rights reserved (CC BY-NC)',
        photo_license_code: 'cc-by-nc',
      },
    ]);
  });

  it('does not expose an all-rights-reserved default photo', async () => {
    const fetchMock = vi
      .fn()
      .mockResolvedValueOnce(
        new Response(
          JSON.stringify({
            results: [
              {
                id: 61905,
                name: 'Lavandula',
                preferred_common_name: 'Lavandas',
                rank: 'genus',
              },
            ],
          }),
          { status: 200 },
        ),
      )
      .mockResolvedValueOnce(
        new Response(
          JSON.stringify({
            results: [
              {
                id: 61905,
                name: 'Lavandula',
                preferred_common_name: 'Lavandas',
                rank: 'genus',
                ancestors: [],
                default_photo: {
                  square_url: 'https://static.inaturalist.org/photos/1/square.jpeg',
                  attribution: '(c) Example, all rights reserved',
                  license_code: null,
                },
              },
            ],
          }),
          { status: 200 },
        ),
      );
    vi.stubGlobal('fetch', fetchMock);

    const result = await searchPlants('lavandas sin licencia prueba única');

    expect(result.data[0]).toMatchObject({
      photoUrl: null,
      photoAttribution: null,
      photoLicenseCode: null,
    });
  });
});
