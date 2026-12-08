# More → Rate store-link recovery

Each pair shows the same More visit after both OS URL attempts rejected. Left is main at `8887675f`. Right is the proposed recovery. These 360 × 640 Chromium captures render the production More screen, rating provider and sheet through React Native Web with bundled fonts and painted More icons. The host adapts native APIs, navigation focus and storage. The URL adapter rejects until explicitly switched to accept. No store account or review is involved.

### iOS manual row

![Before and after. More was silent on the left. On the right, the row explains the failure and offers Try again.](ios.webp)

### Android voluntary store visit after two stars

![Before and after. On the left the sheet closed. On the right, the two stars, feedback action, error, retry and Close remain visible.](android.webp)

### Large reading size

![Android low-star failure in Hindi, English, Gujarati and Kannada at Large.](large.webp)

Both platform branches ran for each language at Standard and Large. The Large capture also enlarged the new notice's font size and leading by 35% in the browser. The retry was reachable with a minimum 44 × 44 target in all 16 cases. Selecting it after enabling the URL adapter produced exactly one further call and cleared the error.

### Reproduce the failure and recovery

From `mobile/`, run the real-entry integration on the proposed change:

```sh
npx jest --runInBand --runTestsByPath src/screens/__tests__/MoreRatingRetry.test.tsx
```

To reproduce the original failures, copy that test into a separate checkout of `8887675f` and run the same command with `-t 'keeps More available|preserves the Android'`. It mounts More and the sheet with the production provider, storage parser and analytics queue. On iOS, both URL calls run but the retry is absent. On Android, five stars close the sheet and two stars followed by the voluntary store action queue both negative and positive sentiment.

For an installed-device check, use a development build with a debugger-controlled `Linking.openURL` boundary. Reject both calls, then allow the next call. In More, scroll to Rate the App. On iOS, press the row. On Android, press the row, select two stars and choose Rate on the store. Verify the failure message, the retry and the single subsequent dispatch. Repeat with four or five stars. Check Back while the first promise is pending, then reject it and confirm the fallback does not open. Check VoiceOver/TalkBack navigation, system text and actual store routing separately. These captures do not establish those native results.
