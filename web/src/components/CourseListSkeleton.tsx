// 과목을 불러오는 동안 검색창과 카드가 들어갈 자리를 미리 보여준다.
export function CourseListSkeleton() {
  return (
    <div role="status">
      <span className="sr-only">과목을 불러오는 중이에요</span>
      <div aria-hidden="true" className="animate-pulse motion-reduce:animate-none">
        <div className="h-12 rounded-xl bg-white" />
        <div className="mt-14 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {Array.from({ length: 6 }, (_, index) => (
            <div key={index} className="h-60 rounded-2xl bg-white p-6">
              <div className="h-4 w-20 rounded bg-[#e8e8ed]" />
              <div className="mt-3 h-6 w-36 rounded bg-[#e8e8ed]" />
              <div className="mt-5 h-4 w-28 rounded bg-[#e8e8ed]" />
              <div className="mt-3 h-4 w-44 rounded bg-[#e8e8ed]" />
            </div>
          ))}
        </div>
      </div>
    </div>
  )
}
