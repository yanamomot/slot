import { useData } from '@/data/store';
import { useSingleFlight, type AfterSave } from '@/hooks/useSingleFlight';

import { clinicSaver, type ClinicSave } from './clinicSave';

/**
 * The one way a screen saves a settings change (rows 9–11), so a second tap cannot save twice: twice
 * would make a second room or closure, or an empty "Відмінити" (ESLint keeps `changeClinic` out of the
 * screens). A bug thrown while saving goes to the crash screen.
 */
export const useClinicSave = (after: AfterSave): ClinicSave => {
  const { changeClinic } = useData();
  const once = useSingleFlight(after);
  return clinicSaver(changeClinic, once, after);
};
