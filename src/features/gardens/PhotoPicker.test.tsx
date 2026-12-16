import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { useState } from 'react';
import { describe, expect, it, vi } from 'vitest';

import { PhotoPicker } from './PhotoPicker';

function PhotoPickerHarness() {
  const [files, setFiles] = useState<File[]>([]);
  const [dates, setDates] = useState<string[]>([]);

  return (
    <PhotoPicker
      dates={dates}
      files={files}
      helperText="Revisa las fotos antes de enviar."
      inputLabel="Fotografías de prueba"
      label="Fotografías"
      max={3}
      onChange={(nextFiles, nextDates) => {
        setFiles(nextFiles);
        setDates(nextDates);
      }}
    />
  );
}

describe('PhotoPicker', () => {
  it('adds files incrementally, previews them and lets the user remove one', async () => {
    const user = userEvent.setup();
    vi.spyOn(URL, 'createObjectURL').mockImplementation((file) => `blob:${(file as File).name}`);
    vi.spyOn(URL, 'revokeObjectURL').mockImplementation(() => undefined);
    render(<PhotoPickerHarness />);

    const input = screen.getByLabelText('Fotografías de prueba');
    const first = new File(['first'], 'primera.jpg', {
      type: 'image/jpeg',
      lastModified: new Date('2026-06-01').getTime(),
    });
    const second = new File(['second'], 'segunda.png', {
      type: 'image/png',
      lastModified: new Date('2026-06-02').getTime(),
    });

    await user.upload(input, first);
    await user.upload(input, second);

    expect(screen.getByText('2 de 3 fotografías seleccionadas.')).toBeInTheDocument();
    expect(screen.getByAltText('Vista previa de primera.jpg')).toHaveAttribute(
      'src',
      'blob:primera.jpg',
    );
    expect(screen.getByAltText('Vista previa de segunda.png')).toBeInTheDocument();

    await user.click(screen.getByRole('button', { name: 'Quitar primera.jpg' }));

    expect(screen.queryByText('primera.jpg')).not.toBeInTheDocument();
    expect(screen.getByText('1 de 3 fotografía seleccionada.')).toBeInTheDocument();
    expect(screen.getByText('segunda.png')).toBeInTheDocument();
  });
});
