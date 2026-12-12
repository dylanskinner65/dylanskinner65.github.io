import {
	Accordion,
	AccordionContent,
	AccordionItem,
	AccordionTrigger,
} from "@/components/ui/accordion";
import { checkpoints } from "@/features/nhl/performance/results";

export function Methodology() {
	return (
		<section className="space-y-3 border-t pt-8">
			<h2 className="text-2xl italic">How I score predictions</h2>
			<p className="max-w-[64ch] text-sm leading-relaxed">
				I count one live forecast per finished game at each checkpoint. I
				exclude reconstructed predictions and older records whose origin I can’t
				verify.
			</p>
			<Accordion type="multiple">
				<AccordionItem value="selection">
					<AccordionTrigger>Which predictions count?</AccordionTrigger>
					<AccordionContent className="max-w-[64ch] space-y-3 leading-relaxed">
						<dl className="space-y-2">
							{checkpoints.map((c) => (
								<div key={c.id}>
									<dt className="font-medium">{c.label}</dt>
									<dd>{c.detail}</dd>
								</div>
							))}
						</dl>
						<p>
							The NHL feed can lag the game clock. If I miss a checkpoint, the
							game drops out of that sample. Each month follows the scheduled
							start in UTC. “All months” pools individual games so busy months
							carry more weight.
						</p>
					</AccordionContent>
				</AccordionItem>
				<AccordionItem value="comparison">
					<AccordionTrigger>What are the comparisons?</AccordionTrigger>
					<AccordionContent className="max-w-[64ch] space-y-3 leading-relaxed">
						<p>
							The baseline gives each team a 50% chance before play and whenever
							the score is tied. During play it uses only the goal difference
							and time left. The same lead counts for more as the clock runs
							down.
						</p>
						<p>
							I compare bookmaker odds only at pregame and closing, using the
							matched quote available when I made the prediction. I convert each
							team’s decimal odds to a probability by taking the reciprocal,
							then divide each by their sum to remove the margin.
						</p>
						<p>
							I rescore the model on just those matched games. Odds coverage can
							vary, so those results may differ from the full sample.
						</p>
					</AccordionContent>
				</AccordionItem>
				<AccordionItem value="scores">
					<AccordionTrigger>How should I read the scores?</AccordionTrigger>
					<AccordionContent className="max-w-[64ch] space-y-3 leading-relaxed">
						<p>
							Accuracy is the share of correct winner picks. An exact 50%
							forecast picks the home team. That makes pregame baseline accuracy
							the home win rate.
						</p>
						<p>
							The Brier score averages the squared difference between home win
							probability and the result (1 for a home win, 0 for a loss). Log
							loss averages the negative natural log of the probability given to
							the winner, with a floor of 10<sup>−15</sup> to keep the score
							finite. It penalizes confident misses especially heavily.
						</p>
						<p>
							Calibration groups forecasts into ten equal ranges. Each starts at
							its lower bound and excludes the upper bound, except the last
							includes 100%. Each dot pairs the group’s mean forecast with its
							actual home win rate. Empty ranges are omitted.
						</p>
					</AccordionContent>
				</AccordionItem>
				<AccordionItem value="limits">
					<AccordionTrigger>How much can I infer?</AccordionTrigger>
					<AccordionContent className="max-w-[64ch] space-y-3 leading-relaxed">
						<p>
							The 95% Wilson intervals show sampling uncertainty around each
							rate, treating games as independent. Small samples can swing
							sharply after a few games. I mark samples below 30 games as
							limited, but larger samples still carry uncertainty.
						</p>
						<p>
							These intervals don’t test the difference between forecasts on the
							same games. Teams play repeatedly, and missing observations can
							skew the sample. Versions and checkpoints can cover different
							games, and later predictions have more information. Differences in
							accuracy alone can’t establish an improvement.
						</p>
					</AccordionContent>
				</AccordionItem>
			</Accordion>
		</section>
	);
}
