export function request() {
  return { payload: null };
}

export function response(ctx) {
  return {
    groupId: ctx.args.groupId,
    kind: ctx.args.kind,
    memberId: ctx.args.memberId,
    displayName: ctx.args.displayName,
    payloadJson: ctx.args.payloadJson,
    sentAtMs: ctx.args.sentAtMs,
  };
}
