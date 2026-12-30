// 열 때까지 기다리게 하는 문. 답이 늦게 오는 상황을 시험할 때 쓴다.
export function makeGate() {
  let open = () => {}
  const opened = new Promise<void>((resolve) => (open = resolve))
  return { opened, open }
}
