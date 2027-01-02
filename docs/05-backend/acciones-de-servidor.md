# Acciones de servidor

Inventario de `src/app/actions`: 73 acciones. Todas devuelven `Result`, salvo las de sesión y
`deleteAccount` cuando acaba bien, que redirigen. Cómo funcionan:
[Guía de backend](guia-backend.md).

**Permiso:** *Sesión* (`asViewer`), *Socio* (`asMember`) o el permiso del cargo (`asStaff`). Las de cargo quedan en el
historial.

## Partidos

`src/app/actions/matches.ts`

| Acción | Qué hace | Permiso |
|---|---|---|
| `createMatch` | Crea un partido | Socio |
| `joinMatch` | Se une en una plaza, solo o guardando la de al lado a su pareja | Socio |
| `moveSeat` | Cambia de plaza | Socio |
| `arrangeSeats` | Cambia las posiciones de los cuatro | Socio |
| `leaveMatch` | Se da de baja | Socio |
| `takeCharge` | Se encarga de la pista | Socio |
| `setCourt` | Apunta la pista y su titular | Socio |
| `noCourt` | Avisa de que no hay pista | Socio |
| `clearCourt` | Quita la pista apuntada | Socio |
| `changeTime` | Cambia la hora | Socio |
| `openToAll` | Abre un privado a los socios | Socio |
| `editConditions` | Cambia nivel, tipo y si es amistoso | Socio |
| `cancelMatch` | Cancela su partido | Socio |
| `sendResult` | Apunta el resultado o propone otro | Socio |
| `answerResult` | Confirma, acepta o rechaza el resultado | Socio |
| `adminCancel` | Cancela un partido, con motivo | `partidos` |
| `adminRemove` | Quita a un jugador, con motivo | `partidos` |
| `adminDecide` | Decide un resultado en disputa | `resultados` |

## Espera, invitaciones y compañeros

`src/app/actions/social.ts`

| Acción | Qué hace | Permiso |
|---|---|---|
| `waitForSeat` | Entra en la lista de espera | Socio |
| `stopWaiting` | Sale de la lista o rechaza la plaza | Socio |
| `declineInvite` | Rechaza una invitación | Socio |
| `inviteCompanions` | Invita a compañeros o a gente con quien ha jugado | Socio |
| `setMute` | Silencia a quien le ha invitado, o vuelve a permitirle | Socio |
| `saveCompanions` | Guarda compañeros | Socio |
| `removeCompanion` | Quita a un compañero | Socio |
| `saveAvailability` | Guarda «Mis alertas» | Socio |
| `saveWishes` | Guarda los días de «Buscar compañeros» | Socio |
| `proposeMatch` | Crea el partido y guarda plaza a tres personas | Socio |
| `reportAbsences` | Marca quién no vino, o lo deshace | Socio |
| `dismissAbsence` | Descarta una ausencia | `socios` |

## Mensajes

`src/app/actions/chat.ts`

| Acción | Qué hace | Permiso |
|---|---|---|
| `sendMessage` | Envía un mensaje | Socio |
| `markChatRead` | Marca leídos los mensajes | Socio |

## Torneos y liga

`src/app/actions/competitions.ts`

| Acción | Qué hace | Permiso |
|---|---|---|
| `proposePair` | Propone pareja a un compañero | Socio |
| `createPairLink` | Crea un enlace para la pareja | Socio |
| `acceptPair` | Acepta ser pareja | Socio |
| `acceptPairLink` | Acepta por enlace | Socio |
| `declinePair` | Rechaza ser pareja | Socio |
| `withdrawPair` | Retira su pareja | Socio |
| `proposeDate` | Propone fecha para un cruce | Socio |
| `acceptDate` | Acepta la fecha | Socio |
| `refuseDate` | Rechaza la fecha | Socio |
| `reportNotPlayed` | Avisa de que no se jugó | Socio |
| `createCompetition` | Crea una competición | `torneos` |
| `extendRegistration` | Amplía la inscripción | `torneos` |
| `publishCompetition` | Publica los cruces | `torneos` |
| `decideFixture` | Decide un cruce | `torneos` |
| `adminWithdrawPair` | Retira una pareja | `torneos` |
| `cancelCompetition` | Cancela la competición | `torneos` |

## Socios y cuenta

`src/app/actions/members.ts`

| Acción | Qué hace | Permiso |
|---|---|---|
| `requestAccess` | Pide el alta | Sesión |
| `saveLevel` | Guarda el cuestionario | Sesión |
| `deleteAccount` | Borra su cuenta y, si recibía correos, le pregunta por qué | Sesión |
| `setMail` | Enciende o apaga los correos | Socio |
| `setQuiet` | Elige qué temas de avisos recibe | Socio |
| `setGender` | Cambia el tipo de partido | Socio |
| `savePhoto` | Guarda su foto | Socio |
| `removePhoto` | Quita su foto | Socio |
| `openNotice` | Marca avisos leídos | Socio |
| `approve` | Aprueba un alta | `altas` |
| `reject` | Rechaza un alta, con motivo | `altas` |
| `suspend` | Suspende a un socio, con motivo | `socios` |
| `readmit` | Readmite a un socio | `socios` |
| `correctMember` | Corrige nombre o número | `socios` |
| `adjustLevel` | Ajusta un nivel, con motivo | `socios` |
| `saveHours` | Guarda las horas de los turnos | `horas` |
| `setRole` | Da o quita un cargo | `cargos` |

## Avisos en el móvil

`src/app/actions/devices.ts`

| Acción | Qué hace | Permiso |
|---|---|---|
| `saveDevice` | Activa los avisos en un dispositivo | Socio |
| `keepDevice` | Los mantiene al volver a entrar | Socio |
| `removeDevice` | Los apaga | Socio |
| `testDevice` | Envía una prueba | Socio |

## Baja

`src/app/actions/farewell.ts`

| Acción | Qué hace | Permiso |
|---|---|---|
| `sendLeaveReason` | Guarda por qué se fue, sin nombre | Público, con un enlace válido y límite de uso |

## Sesión

`src/app/actions/session.ts`

| Acción | Qué hace | Permiso |
|---|---|---|
| `signIn` | Empieza la entrada con Google | Público |
| `signInDemo` | Entra en la muestra. Solo en modo demostración | Público |
| `signOut` | Cierra la sesión | Sesión |

