# Icon

Default for new code: **Lucide** (`lucide-react-native`), the icon set the
prototype is drawn with. UI kit: `/dev/ui-kit`, section "Icons (Lucide)".

## Use

```tsx
import { Calendar } from 'lucide-react-native';

<Calendar size={size.icon} color={colors.text} />
```

## Usage rules

| Case | Rule |
| ---- | ---- |
| size | `size.iconSmall` (20) beside 16–18 px text, `size.icon` (24) in buttons, headers and tabs |
| colour | a colour token: `text`, `textMuted`, or `primaryText` for teal (never `primary`, which is a fill and fails contrast on the dark surface) |
| stroke | Lucide's default 2 |
| icon-only button | gets `accessibilityLabel` and a touch area of `minHitArea` |

## Don't

- Hand-drawn SVG paths or another icon set.
