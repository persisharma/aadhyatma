import React from "react";
import TestRenderer, { act } from "react-test-renderer";
import HomeStackNavigator from "../HomeStackNavigator";
const mockStack: {
  props?: { initialRouteName?: string; children?: React.ReactNode };
} = {};
jest.mock("@react-navigation/native-stack", () => ({
  createNativeStackNavigator: () => ({
    Navigator: (props: { children?: React.ReactNode }) => {
      mockStack.props = props;
      return props.children;
    },
    Screen: () => null,
  }),
}));
jest.mock("@/screens/HomeScreen", () => ({
  __esModule: true,
  default: () => null,
}));
jest.mock("../lazyScreen", () => ({ lazyScreen: () => () => null }));
// A Home mount must never evaluate the native WebView/player route.
jest.mock("@/screens/DarshanPlayerScreen", () => {
  throw new Error("Darshan player evaluated at startup");
});
it("keeps Home available and all hidden Live Darshan routes unregistered", () => {
  let tree!: TestRenderer.ReactTestRenderer;
  act(() => {
    tree = TestRenderer.create(<HomeStackNavigator />);
  });
  expect(mockStack.props?.initialRouteName).toBe("Home");
  const screens = React.Children.toArray(mockStack.props?.children) as React.ReactElement<{ name: string }>[];
  const names = screens.map((screen) => screen.props.name);
  expect(names[0]).toBe("Home");
  expect(names).toContain("TheerthDetail");
  for (const name of ["DarshanQuick", "DarshanList", "DarshanPlayer"]) {
    expect(names).not.toContain(name);
  }
  act(() => tree.unmount());
});
