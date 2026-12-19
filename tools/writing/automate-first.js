module.exports = {
  slug: 'what-to-automate-first-in-a-small-business', order: 2, date: '2026-12-19', topic: 'Automation',
  title: 'What to automate first in a small business',
  description: 'How to choose the first task to automate: score it on four questions, keep a person at the decision, and avoid the mistakes that make automations fail quietly. From someone who builds them.',
  image: '/images/story-dubai.webp', alt: 'Stripe, Payfunnel, Make, Zoho Books, Monday and Slack connected end to end',
  about: 'I have led automation work for programmes and businesses since 2023. If you want a team thinking about this together, see my <a href="/speaker">talks and workshops</a>.',
  body: `
    <p class="lead">Most people start with the most impressive thing to automate. Start with the most boring one.</p>
    <p>I build automations for a living. The ones that lasted were rarely clever. They took one dull, repeated job off someone's desk, and they told a person when something looked wrong.</p>

    <h2>The short answer</h2>
    <p>Automate the task that <b>happens often, follows the same steps, starts with clean information, and is cheap to get wrong</b>. For many small businesses that is one of these: payment reminders, filing documents, copying orders into a sheet, or answering the same five customer questions.</p>

    <h2>Score the task on four questions</h2>
    <p>List everything you did last week that felt like copying. Give each one a point for every yes:</p>
    <div class="chain">
      <div><p style="margin:0"><b>Does it happen at least every week?</b><span>A yearly task rarely pays back the time it takes to automate.</span></p></div>
      <div><p style="margin:0"><b>Could you write the steps on one page?</b><span>If you cannot explain it to a new assistant, you cannot explain it to software.</span></p></div>
      <div><p style="margin:0"><b>Does the information already arrive digitally?</b><span>A form or a sheet is easy. A photo of a handwritten note is a second project.</span></p></div>
      <div><p style="margin:0"><b>Is a mistake cheap and easy to undo?</b><span>A wrong reminder is embarrassing. A wrong payment is a loss.</span></p></div>
    </div>
    <p>Four points: start there. Two or fewer: leave it alone for now.</p>

    <h2>Two examples from my own work</h2>
    <p><b>Recordings that filed themselves.</b> A team was moving class recordings by hand from one tool to another. Connecting the two saved more than ₦1 million a year. Nobody would call it exciting. That was the point.</p>
    <p><b>Applications, with a person at the end.</b> On an admissions process I supervised, AI did the first read of each application, and a person made the decision. Manual review time fell by more than 60%. The time saved came from the reading. The judgement stayed human.</p>

    <h2>Keep a person where the judgement is</h2>
    <p>A good first design has three parts: the software <b>collects</b>, the software <b>prepares</b>, and a person <b>approves</b>. After a few months of approving without changes, you can decide whether that step is still needed. Earn the trust first.</p>

    <h2>How automations fail</h2>
    <ul>
      <li><b>Silently.</b> The worst failure is not an error message. It is nothing. I once had payment notices stop arriving because a domain name had expired, and no alarm rang. Make every automation report that it ran, even when all is well.</li>
      <li><b>On one strange record.</b> One bad entry can stop everything behind it. Skip it, flag it and carry on.</li>
      <li><b>By saying "done" too early.</b> "Sent" is not "received". Only mark something complete when the other side confirms it.</li>
      <li><b>By automating a mess.</b> If the process is confused, the software makes confusion faster. Fix the steps on paper first.</li>
    </ul>

    <h2>A two-week plan</h2>
    <ol>
      <li><b>Days 1 to 3:</b> note every repeated task and how long it takes.</li>
      <li><b>Day 4:</b> score them and choose one.</li>
      <li><b>Day 5:</b> write the steps on one page.</li>
      <li><b>Days 6 to 9:</b> build the smallest version, with tools you already pay for if you can.</li>
      <li><b>Days 10 to 14:</b> run it beside the manual way and compare. Switch only when they agree.</li>
    </ol>
    <p>Then use the hours you got back for something only you can do. That is the real return.</p>`,
  faq: [
    ['Do I need to know how to code to automate my business?', 'No. Tools that connect apps with blocks and arrows cover many first projects. Code helps when the steps are unusual, the volume is high or the work involves money.'],
    ['Should I use AI or a simple automation?', 'If the rule is clear, use a simple automation: it is cheaper and gives the same answer every time. Use AI when the input is messy language, such as emails or applications, and let a person check the result.'],
    ['What should I never automate first?', 'Anything that sends money, deletes records or speaks to an upset customer. Those can come later, with approvals in place.'],
  ],
};
