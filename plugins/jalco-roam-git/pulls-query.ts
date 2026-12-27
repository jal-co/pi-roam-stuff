// What the pull requests page asks GitHub: GraphQL, but for the changed files and a reply, which only REST gives.

const ACTOR = "login avatarUrl(size: 64) __typename";
const PULL_ACTOR = `author { ${ACTOR} }`;

const ROW = `... on PullRequest {
  number title url state isDraft additions deletions updatedAt mergeable reviewDecision ${PULL_ACTOR}
  repository { nameWithOwner isPrivate }
  labels(first: 5) { nodes { name color } }
  commits(last: 1) { nodes { commit { statusCheckRollup { state } } } }
}`;

/** The most rows of each group. */
export const ROWS_ASKED = 50;

/** One group of the list; each is asked by itself, as GitHub gives up on all three at once. */
export const LIST_QUERY = `query($query: String!) {
  search(query: $query, type: ISSUE, first: ${ROWS_ASKED}) { pageInfo { hasNextPage } nodes { ${ROW} } }
}`;

const REMARK = `id databaseId ${PULL_ACTOR} createdAt bodyHTML url`;
const BY = `actor { ${ACTOR} } createdAt`;

export const PULL_QUERY = `query($owner: String!, $name: String!, $number: Int!) {
  viewer { login avatarUrl(size: 64) }
  repository(owner: $owner, name: $name) {
    isPrivate viewerPermission viewerDefaultMergeMethod autoMergeAllowed
    squashMergeAllowed mergeCommitAllowed rebaseMergeAllowed
    pullRequest(number: $number) {
      id title url state isDraft ${PULL_ACTOR} headRefName baseRefName headRefOid additions deletions changedFiles
      createdAt updatedAt bodyHTML mergeable mergeStateStatus reviewDecision
      viewerCanUpdate viewerCanUpdateBranch viewerCanEnableAutoMerge autoMergeRequest { enabledAt }
      labels(first: 20) { nodes { name color } }
      reviewRequests(first: 20) { nodes { requestedReviewer { __typename
        ... on User { login avatarUrl(size: 64) } ... on Bot { login avatarUrl(size: 64) }
        ... on Mannequin { login avatarUrl(size: 64) } ... on Team { name avatarUrl(size: 64) } } } }
      comments(last: 60) { totalCount nodes { ${REMARK} isMinimized } }
      reviews(last: 60) { totalCount nodes { ${REMARK} state commit { oid } } }
      reviewThreads(last: 60) { totalCount nodes {
        id path line originalLine diffSide isOutdated isResolved viewerCanResolve viewerCanUnresolve viewerCanReply
        comments(first: 30) { totalCount nodes { ${REMARK} diffHunk } } } }
      commits(last: 60) { totalCount nodes { url commit {
        oid messageHeadline committedDate
        author { name avatarUrl(size: 64) user { login avatarUrl(size: 64) } } statusCheckRollup { state } } } }
      head: commits(last: 1) { nodes { commit { statusCheckRollup { contexts(first: 100) {
        pageInfo { hasNextPage }
        nodes { __typename
          ... on CheckRun { name status conclusion startedAt completedAt detailsUrl isRequired(pullRequestNumber: $number)
            checkSuite { app { name logoUrl(size: 64) } workflowRun { workflow { name } } } }
          ... on StatusContext { context state targetUrl avatarUrl(size: 64) createdAt isRequired(pullRequestNumber: $number)
            creator { login } } } } } } } }
      timelineItems(last: 60, itemTypes: [MERGED_EVENT, CLOSED_EVENT, REOPENED_EVENT, READY_FOR_REVIEW_EVENT,
        CONVERT_TO_DRAFT_EVENT, HEAD_REF_FORCE_PUSHED_EVENT, HEAD_REF_DELETED_EVENT, REVIEW_REQUESTED_EVENT,
        LABELED_EVENT, RENAMED_TITLE_EVENT, AUTO_MERGE_ENABLED_EVENT]) { nodes { __typename
          ... on MergedEvent { id ${BY} mergeRefName }
          ... on ClosedEvent { id ${BY} }
          ... on ReopenedEvent { id ${BY} }
          ... on ReadyForReviewEvent { id ${BY} }
          ... on ConvertToDraftEvent { id ${BY} }
          ... on HeadRefForcePushedEvent { id ${BY} afterCommit { abbreviatedOid } }
          ... on HeadRefDeletedEvent { id ${BY} headRefName }
          ... on ReviewRequestedEvent { id ${BY} requestedReviewer {
            ... on User { login } ... on Bot { login } ... on Mannequin { login } ... on Team { name } } }
          ... on LabeledEvent { id ${BY} label { name } }
          ... on RenamedTitleEvent { id ${BY} currentTitle }
          ... on AutoMergeEnabledEvent { id ${BY} } } }
    }
  }
}`;

/** A mutation taking one `input`; its answer is not used. */
const mutation = (name: string, input: string) =>
	`mutation($input: ${input}!) { ${name}(input: $input) { clientMutationId } }`;

export const MUTATIONS = {
	comment: mutation("addComment", "AddCommentInput"),
	review: mutation("addPullRequestReview", "AddPullRequestReviewInput"),
	resolve: mutation("resolveReviewThread", "ResolveReviewThreadInput"),
	unresolve: mutation("unresolveReviewThread", "UnresolveReviewThreadInput"),
	merge: mutation("mergePullRequest", "MergePullRequestInput"),
	autoOn: mutation("enablePullRequestAutoMerge", "EnablePullRequestAutoMergeInput"),
	autoOff: mutation("disablePullRequestAutoMerge", "DisablePullRequestAutoMergeInput"),
	updateBranch: mutation("updatePullRequestBranch", "UpdatePullRequestBranchInput"),
	ready: mutation("markPullRequestReadyForReview", "MarkPullRequestReadyForReviewInput"),
	draft: mutation("convertPullRequestToDraft", "ConvertPullRequestToDraftInput"),
	close: mutation("closePullRequest", "ClosePullRequestInput"),
	reopen: mutation("reopenPullRequest", "ReopenPullRequestInput"),
} as const;
