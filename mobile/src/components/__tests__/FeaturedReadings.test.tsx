import React, * as mockReact from 'react';
import TestRenderer, { act } from 'react-test-renderer';
import { Pressable as mockPressable, Text as mockText } from 'react-native';
import FeaturedReadings from '@/components/home/FeaturedReadings';
import { homeLayout } from '@/utils/homeLayout';

jest.mock('@/components/CategoryCard', () => ({
  __esModule: true,
  default: (props: { testID: string; onPress: () => void }) =>
    mockReact.createElement(mockPressable, { testID: props.testID, onPress: props.onPress }),
}));
jest.mock('@/contexts/NewContentContext', () => ({
  useNewContent: () => ({ isNew: () => false, hasNewInCategory: () => false, markSeen: jest.fn() }),
}));
jest.mock('@/contexts/TilePressContext', () => ({
  useTilePress: () => ({
    beginTilePress: jest.fn(),
    finishTilePress: jest.fn(),
    activateTile: (action: () => void) => action(),
  }),
}));
jest.mock('@/data/gita/language', () => ({ useGitaLanguage: () => ({ lang: 'hi' }) }));
jest.mock('@/theme/ThemeContext', () => ({
  useTheme: () => ({ colors: { inkSoft: '#000' }, radii: { lg: 12 } }),
}));

function pressTile(id: string) {
  const navigate = jest.fn();
  let tree!: TestRenderer.ReactTestRenderer;
  act(() => {
    tree = TestRenderer.create(
      <FeaturedReadings navigation={{ navigate } as never} width={360} largeText={false} launcherHeight={72} />,
    );
  });
  act(() => {
    tree.root.findByProps({ testID: `home-featured-${id}` }).props.onPress();
  });
  return navigate;
}

describe('FeaturedReadings', () => {
  // The painted tiles carry their own captions, so the grid has no section
  // heading; it frees a line of Home's first screen (11 Dec 2026).
  it('shows the six tiles without a section heading', () => {
    let tree!: TestRenderer.ReactTestRenderer;
    act(() => {
      tree = TestRenderer.create(
        <FeaturedReadings navigation={{ navigate: jest.fn() } as never} width={360} largeText={false} launcherHeight={72} />,
      );
    });
    expect(tree.root.findAll(node => node.props.accessibilityRole === 'header')).toHaveLength(0);
    expect(tree.root.findAllByType(mockText)).toHaveLength(0);
    expect(tree.root.findAll(node => node.props.testID?.startsWith('home-featured-') && node.props.icon)).toHaveLength(6);
  });

  it('opens the Bhagavad Gita chapters listing, not the chapter 1 reader', () => {
    expect(pressTile('bhagavad-gita')).toHaveBeenCalledWith('GitaChapters');
  });

  it('opens Gita Saar on its themes listing', () => {
    expect(pressTile('gita-saar')).toHaveBeenCalledWith('GitaSaarChapters');
  });

  it.each([1, 1.3])('keeps every cover at Home\'s icon-tile height (font scale %s)', (fontScale) => {
    const layout = homeLayout(393, fontScale, 3);
    let tree!: TestRenderer.ReactTestRenderer;
    act(() => {
      tree = TestRenderer.create(
        <FeaturedReadings
          navigation={{ navigate: jest.fn() } as never}
          width={layout.gridWidth}
          largeText={layout.largeText}
          launcherHeight={layout.launcherHeight}
        />,
      );
    });
    if (fontScale === 1) expect(layout.launcherHeight).toBe(72);
    const tiles = tree.root.findAll(node => node.props.testID?.startsWith('home-featured-') && node.props.icon);
    expect(tiles).toHaveLength(6);
    for (const tile of tiles) {
      expect(tile.props.launcherHeight).toBe(layout.launcherHeight);
      expect(tile.props.icon.props.style.height).toBe(layout.launcherHeight - 2);
    }
  });
});
