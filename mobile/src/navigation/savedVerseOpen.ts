import { StackActions, TabActions } from '@react-navigation/native';

type StateLike = {
  key?: string;
  routeNames?: readonly string[];
  routes?: readonly { name: string; state?: StateLike }[];
};
type ContainerLike = {
  getRootState?: () => unknown;
  dispatch?: (action: never) => void;
};

/** The navigator state that owns the Home tab, searched from the root down. */
function findTabState(state: StateLike | undefined, depth = 0): StateLike | undefined {
  if (!state || !Array.isArray(state.routes) || depth > 4) return undefined;
  if (state.routes.some((route) => route.name === 'HomeTab')) return state;
  for (const route of state.routes) {
    const found = findTabState(route.state, depth + 1);
    if (found) return found;
  }
  return undefined;
}

/**
 * Opens a saved verse from a Saved verses list that is NOT on the Home stack
 * (the Settings mounting), so that Back from the verse lands on Saved verses.
 *
 * The reader lives on the Home stack. Two `navigate('HomeTab', …)` calls in one
 * tick do not work: the tab router replaces HomeTab's params, so the Home stack
 * only ever sees the second target and the list is never pushed. Instead the
 * Home stack is addressed by its key: bring Saved verses to the top (reusing
 * one already in the stack, so repeated use does not grow it), push the reader
 * over it, then show the Home tab.
 *
 * `container` is the navigation container (`NavigationContainerRefContext`):
 * only its root state carries the Home stack's key while that stack is still
 * on its first screen. Returns false when the Home stack cannot be addressed
 * (no container, or it does not register both routes); the caller then opens
 * the reader the old way.
 */
export function openSavedVerseOnHome(
  container: ContainerLike | null | undefined,
  target: { screen: string; params?: object },
): boolean {
  if (!container?.getRootState || !container.dispatch) return false;
  let root: StateLike | undefined;
  try {
    root = container.getRootState() as StateLike | undefined;
  } catch {
    return false;
  }
  const tabState = findTabState(root);
  const home = tabState?.routes?.find((route) => route.name === 'HomeTab')?.state;
  if (
    !tabState?.key || !home?.key || !Array.isArray(home.routes) ||
    !home.routeNames?.includes('Wishlist') || !home.routeNames.includes(target.screen)
  ) {
    return false;
  }
  const dispatch = (action: object) => container.dispatch?.(action as never);
  const listInStack = home.routes.some((route) => route.name === 'Wishlist');
  dispatch({
    ...(listInStack ? StackActions.popTo('Wishlist') : StackActions.push('Wishlist')),
    target: home.key,
  });
  dispatch({ ...StackActions.push(target.screen, target.params), target: home.key });
  dispatch({ ...TabActions.jumpTo('HomeTab'), target: tabState.key });
  return true;
}
