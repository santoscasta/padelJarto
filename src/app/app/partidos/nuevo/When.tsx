import { Calendar, dayClass, DayFace } from '@/components/match/DayNav';
import { Choice } from '@/components/ui/Choice';
import { Banner, ErrorText } from '@/components/ui/Notice';
import { COURTS } from '@/lib/domain/match';
import { capital, dayLong } from '@/lib/domain/time';
import type { DayChoice } from './types';

type Props = {
  days: ReadonlyArray<DayChoice>; choice: DayChoice; onDay: (day: string) => void;
  time: string | null; onTime: (time: string) => void; error: string | null;
  /** Día pedido que ya no se puede elegir. */
  gone: string | null;
  /** Aún no ha elegido día. */
  noDay: boolean;
};
const isFull = (h: DayChoice['hours'][number]) => h.courts.length >= COURTS.length;

/** Cuándo: día y hora. */
export function When({ days, choice, onDay, time, onTime, error, gone, noDay }: Props) {
  const full = choice.hours.filter(isFull).map((h) => h.time);
  return (
    <section id="cuando" className="grupo" aria-labelledby="titulo-cuando">
      <h2 id="titulo-cuando" className="text-hora">Cuándo</h2>
      {gone && <Banner tone="aviso">El {dayLong(gone)} ya no está disponible. Elige otro día.</Banner>}
      <fieldset className="min-w-0">
        <legend className="leyenda">{noDay ? 'Elige el día' : `Día: ${dayLong(choice.day)}`}</legend>
        <Calendar days={days.map((d) => d.day)} selected={choice.day}>
          {days.map((d, i) => (
            <label key={d.day} className={dayClass(i === 0, true)}>
              <input type="radio" name="dia" checked={!noDay && choice.day === d.day} onChange={() => onDay(d.day)} aria-label={capital(dayLong(d.day))} />
              <DayFace day={d.day} today={i === 0} />
            </label>
          ))}
        </Calendar>
        {choice.busy && !noDay && <div className="mt-3"><ErrorText>Ya tienes un partido ese día. Elige otro.</ErrorText></div>}
      </fieldset>
      <div>
        {noDay ? <><h3 className="leyenda">Hora de inicio</h3><p>{time ? `La otra vez fue a las ${time}. ` : ''}Elige antes el día.</p><ErrorText>{error}</ErrorText></> : choice.hours.length === 0
          ? <><h3 className="leyenda">Hora</h3><p>Hoy ya no quedan horas. Elige otro día.</p></>
          : (
            <Choice
              name="hora" legend="Hora de inicio" columns={4} value={time} onChange={onTime} error={error}
              options={choice.hours.map((h) => ({ value: h.time, label: <span className="cifras">{h.time}</span>, disabled: isFull(h) }))}
            />
          )}
        {!noDay && full.length > 0 && <p className="mt-2 text-menor">{full.join(', ')}: las 4 pistas están ocupadas.</p>}
        <p className="mt-2 text-menor text-tinta-suave">Dura 1 h 30. Aquí no sabemos qué pistas quedan libres: compruébalo en el Área de Socios.</p>
      </div>
    </section>
  );
}
