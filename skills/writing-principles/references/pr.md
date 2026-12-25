# Pull request

Use the Conventional Commit subject as the title. Open with what changes and why it matters. Link the issue when there is one.

Give reviewers what the diff leaves out. Explain a surprising choice or point to a specific risk when it needs a second look. Skip file lists, commit summaries and the work log.

Say what you checked and what happened. Flag important gaps and why they remain.

## Visual evidence

- For a visible change, attach before and after screenshots in the same state and viewport. For a new screen, one screenshot is enough. Include the widths affected by responsive changes.
- For motion or interaction, show a short recording. For keyboard or screen reader behavior, give the steps and observed result.
- Skip media when nothing visible changes. If you can't attach useful evidence, say what the reviewer can do to reproduce the change.

## Examples

> Retrying a timed-out payment can’t charge the customer twice. Both attempts use the same payment key.
>
> I dropped the first response and retried. The sandbox recorded one charge.

> The checkout button stays visible when the mobile keyboard opens. On short screens the address form pushed it below the keyboard.
>
> _Before and after screenshots at 375 × 667 with the address field focused_
>
> Verified on Android. I couldn’t check iOS because I had no device or simulator.
