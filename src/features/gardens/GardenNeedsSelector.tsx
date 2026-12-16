import type { GardenNeed } from '../../../shared/contracts/gardens';
import { gardenNeedOptions } from './garden-needs';

type GardenNeedsSelectorProps = {
  value: GardenNeed[];
  onChange: (needs: GardenNeed[]) => void;
};

export function GardenNeedsSelector({ value, onChange }: GardenNeedsSelectorProps) {
  return (
    <fieldset className="rounded-[1.5rem] border border-[#cbdcc4] bg-gradient-to-br from-[#fbfcf6] to-[#eaf3e4] p-5 shadow-sm sm:p-6">
      <legend className="rounded-full border border-[#cbdcc4] bg-[#e7f1e1] px-3 py-1 font-semibold text-[#28563b]">
        Necesidades
      </legend>
      <p className="text-sm leading-6 text-[#617565]">
        Marca las tareas con las que la comunidad puede ayudar a cuidar el jardín.
      </p>
      <div className="mt-4 grid gap-3 sm:grid-cols-2">
        {gardenNeedOptions.map((option) => {
          const checked = value.includes(option.value);
          return (
            <label
              className={`flex cursor-pointer gap-3 rounded-xl border p-4 transition ${
                checked
                  ? 'border-[#6f9d70] bg-[#dfeeda] shadow-sm ring-2 ring-[#7fac75]/15'
                  : 'border-[#d3e2cd] bg-white/80 hover:border-[#9fbe97] hover:bg-white'
              }`}
              key={option.value}
            >
              <input
                checked={checked}
                className="mt-1 h-4 w-4 accent-[#4f845b]"
                onChange={(event) =>
                  onChange(
                    event.target.checked
                      ? [...value, option.value]
                      : value.filter((need) => need !== option.value),
                  )
                }
                type="checkbox"
              />
              <span>
                <span className="block font-semibold text-[#28563b]">
                  <span aria-hidden="true">{option.icon}</span> {option.label}
                </span>
                <span className="mt-1 block text-sm leading-5 text-[#687d6d]">
                  {option.description}
                </span>
              </span>
            </label>
          );
        })}
      </div>
    </fieldset>
  );
}
