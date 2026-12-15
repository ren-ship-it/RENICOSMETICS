/** Keeps late provider results from replacing the currently selected admin context. */
export class SidekickRequestGate {
  private revision = 0;

  begin() {
    this.revision += 1;
    return this.revision;
  }

  invalidate() {
    this.revision += 1;
  }

  isCurrent(revision: number) {
    return revision === this.revision;
  }
}
