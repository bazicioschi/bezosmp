import { beforeEach, describe, expect, it } from 'vitest';
import { applyBezoClassicTheme, AVAILABLE_THEMES, THEME_NAME } from './theme';

describe('bezo classic theme', () => {
  beforeEach(() => {
    document.documentElement.className = '';
    document.documentElement.removeAttribute('style');
    localStorage.clear();
  });

  it('offers only the Minecraft theme, named bezo classic', () => {
    expect(AVAILABLE_THEMES).toEqual(['dark']);
    expect(THEME_NAME).toBe('bezo classic');
  });

  it('replaces a previously saved alternate theme and its custom colors', () => {
    const root = document.documentElement;
    root.classList.add('bazimazi-mode', 'light-mode');
    root.style.setProperty('--background', '0 0% 98%');
    root.style.setProperty('--primary', '45 100% 50%');
    localStorage.setItem('mc-theme', 'bazimazi');
    localStorage.setItem('mc-custom-theme', '{"primary":"#00ff00"}');

    applyBezoClassicTheme(root);

    expect(root.classList.contains('dark-mode')).toBe(true);
    expect(root.classList.contains('bazimazi-mode')).toBe(false);
    expect(root.classList.contains('light-mode')).toBe(false);
    expect(root.style.getPropertyValue('--background')).toBe('');
    expect(root.style.getPropertyValue('--primary')).toBe('');
    expect(localStorage.getItem('mc-theme')).toBe('dark');
    expect(localStorage.getItem('mc-custom-theme')).toBeNull();
  });
});
