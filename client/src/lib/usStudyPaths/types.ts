/** These plans organize practice in an existing bank. They never grant an
 * entitlement, alter a scored mock, or certify that a grade is covered. */
export type StudyStep = {
  module: string;
  task: string;
  example: string;
  solution: string;
};
export type StudyPath = {
  id: string;
  label: string;
  scope: string;
  steps: StudyStep[];
  source: { title: string; url: string };
};
export type CoursePaths = Record<string, StudyPath[]>;
