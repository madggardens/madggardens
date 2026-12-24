import { fireEvent, render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it, vi } from 'vitest';

import { PhotoLightbox } from './PhotoLightbox';

describe('PhotoLightbox', () => {
  it('navigates with controls, arrow keys and horizontal swipes', async () => {
    const user = userEvent.setup();
    const onNext = vi.fn();
    const onPrevious = vi.fn();

    render(
      <PhotoLightbox
        alt="Jardín en primavera"
        dateLabel="20 de mayo de 2026"
        nextUrl="/next.jpg"
        previousUrl="/previous.jpg"
        onClose={vi.fn()}
        onNext={onNext}
        onPrevious={onPrevious}
        positionLabel="2 de 4"
        url="/photo.jpg"
      />,
    );

    expect(screen.getByText('2 de 4')).toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: 'Ver fotografía siguiente' }));
    expect(onNext).toHaveBeenCalledTimes(1);

    fireEvent.keyDown(document, { key: 'ArrowLeft' });
    expect(onPrevious).toHaveBeenCalledTimes(1);

    const photo = screen.getByRole('img', { name: 'Jardín en primavera' });
    const viewer = photo.parentElement!;
    fireEvent.touchStart(viewer, { touches: [{ clientX: 220, clientY: 100 }] });
    fireEvent.touchMove(viewer, { touches: [{ clientX: 135, clientY: 105 }] });
    expect(viewer).toHaveStyle({ transform: 'translateX(-85px)' });
    fireEvent.touchEnd(viewer, { changedTouches: [{ clientX: 100, clientY: 105 }] });
    expect(onNext).toHaveBeenCalledTimes(2);
    expect(viewer.style.transform).toBe('');

    fireEvent.touchStart(viewer, { touches: [{ clientX: 220, clientY: 100 }] });
    fireEvent.touchMove(viewer, { touches: [{ clientX: 205, clientY: 175 }] });
    fireEvent.touchEnd(viewer, { changedTouches: [{ clientX: 200, clientY: 220 }] });
    expect(onNext).toHaveBeenCalledTimes(2);
  });
});
