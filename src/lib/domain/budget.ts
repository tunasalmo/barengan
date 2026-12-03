export function redistributeContributionTargets(
  total: number,
  members: Array<{ user_id: string; target_amount: number }>,
): Record<string, number> {
  if (!Number.isSafeInteger(total) || total < 0) {
    throw new RangeError("Total target must be a non-negative safe integer.");
  }
  if (members.some((member) => !Number.isSafeInteger(member.target_amount) || member.target_amount < 0)) {
    throw new RangeError("Member targets must be non-negative safe integers.");
  }
  if (members.length === 0) return {};

  const weights = members.map((member) => member.target_amount);
  const currentTotal = weights.reduce((sum, weight) => sum + BigInt(weight), 0n);
  const allocationWeights = currentTotal === 0n ? members.map(() => 1n) : weights.map(BigInt);
  const weightTotal = allocationWeights.reduce((sum, weight) => sum + weight, 0n);
  let allocated = 0;

  return Object.fromEntries(members.map((member, index) => {
    const amount = index === members.length - 1
      ? total - allocated
      : Number((BigInt(total) * allocationWeights[index]) / weightTotal);
    allocated += amount;
    return [member.user_id, amount];
  }));
}
